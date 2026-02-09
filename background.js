import { findChatbot, resolveChatbotUrl } from "./shared/chatbots.js";
import { getConfigurations, getCustomChatbots, initializeDefaults } from "./shared/storage.js";
import { urlMatchesPattern } from "./shared/url-matcher.js";

// Pending prompt fills: tabId -> { message, chatbot }
const pendingFills = new Map();

// Initialize defaults on install
chrome.runtime.onInstalled.addListener(() => {
  initializeDefaults().then(() => updateBadge());
});

// ── Badge: show matching configuration count ────────

chrome.action.setBadgeBackgroundColor({ color: "#2563eb" });

async function updateBadge() {
  try {
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const tab = tabs[0];
    if (!tab?.url) {
      chrome.action.setBadgeText({ text: "" });
      return;
    }

    const configs = await getConfigurations();
    const count = configs.filter(
      (c) => c.enabled && urlMatchesPattern(tab.url, c.urlFilter)
    ).length;

    chrome.action.setBadgeText({ text: count > 0 ? String(count) : "" });
  } catch {
    // Service worker may wake before any window exists
  }
}

// Update badge when the user switches tabs
chrome.tabs.onActivated.addListener(() => updateBadge());

// Update badge when a tab navigates or finishes loading
chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => {
  if (changeInfo.url || changeInfo.status === "complete") {
    updateBadge();
  }
});

// Update badge when configurations change in storage
chrome.storage.onChanged.addListener((changes) => {
  if (changes.configurations) {
    updateBadge();
  }
});

// Update badge on service worker startup
updateBadge();

// Handle messages from popup
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.action === "openChatbot") {
    handleOpenChatbot(request).then(sendResponse);
    return true; // async response
  }
});

async function handleOpenChatbot({ configName, chatbotId, message, accountIndex }) {
  const customChatbots = await getCustomChatbots();
  const chatbot = findChatbot(chatbotId, customChatbots);

  if (!chatbot) {
    return { success: false, error: `Chatbot not found: ${chatbotId}` };
  }

  const url = resolveChatbotUrl(chatbot, accountIndex);
  const tab = await chrome.tabs.create({ url });

  pendingFills.set(tab.id, { message, chatbot });

  return { success: true };
}

// Listen for tab completion to inject the fill script
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status !== "complete") return;
  if (!pendingFills.has(tabId)) return;

  const { message, chatbot } = pendingFills.get(tabId);
  pendingFills.delete(tabId);

  chrome.scripting.executeScript({
    target: { tabId },
    func: fillPrompt,
    args: [message, chatbot.inputSelector],
  });
});

// Clean up if a pending tab is closed before loading
chrome.tabs.onRemoved.addListener((tabId) => {
  pendingFills.delete(tabId);
});

/**
 * Injected into the chatbot page. Polls for the input element, then fills it.
 */
function fillPrompt(text, selector) {
  const MAX_WAIT = 10000;
  const INTERVAL = 300;
  let elapsed = 0;

  const timer = setInterval(() => {
    const el = document.querySelector(selector);
    if (el) {
      clearInterval(timer);
      fillElement(el, text);
    } else {
      elapsed += INTERVAL;
      if (elapsed >= MAX_WAIT) {
        clearInterval(timer);
        console.warn("[Watson the Web] Timed out waiting for input element:", selector);
      }
    }
  }, INTERVAL);

  function fillElement(el, text) {
    el.focus();

    if (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && el.type !== "hidden")) {
      // Standard form elements
      el.value = text;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    } else if (el.isContentEditable) {
      // Contenteditable elements (Gemini, Claude, etc.)
      // Try execCommand first (works with most frameworks)
      const success = document.execCommand("insertText", false, text);
      if (!success) {
        // Fallback: set textContent and dispatch input
        el.textContent = text;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }
  }
}
