import { getConfigurations, getCustomChatbots } from "./shared/storage.js";
import { urlMatchesPattern } from "./shared/url-matcher.js";
import { findChatbot } from "./shared/chatbots.js";

const content = document.getElementById("content");
const manageLink = document.getElementById("manage-link");

manageLink.addEventListener("click", (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

async function init() {
  // Get the current tab's URL
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const currentUrl = tab?.url || "";

  const configs = await getConfigurations();
  const customChatbots = await getCustomChatbots();

  // If no configurations exist at all, show welcome
  if (configs.length === 0) {
    content.innerHTML = `
      <div class="message">
        No configurations yet.<br>
        <a href="#" id="setup-link">Set up your first configuration</a>
      </div>
    `;
    document.getElementById("setup-link").addEventListener("click", (e) => {
      e.preventDefault();
      chrome.runtime.openOptionsPage();
    });
    return;
  }

  // Filter to enabled configs matching the current URL
  const matching = configs.filter(
    (c) => c.enabled && urlMatchesPattern(currentUrl, c.urlFilter)
  );

  if (matching.length === 0) {
    content.innerHTML = `
      <div class="message">No matching configurations for this page.</div>
    `;
    return;
  }

  // Render matching configurations
  const list = document.createElement("ul");
  list.className = "config-list";

  for (const config of matching) {
    const chatbot = findChatbot(config.chatbotId, customChatbots);
    const chatbotName = chatbot ? chatbot.name : config.chatbotId;

    const li = document.createElement("li");
    li.className = "config-item";
    li.innerHTML = `
      <div class="config-info">
        <div class="config-name">${escapeHtml(config.name)}</div>
        <div class="config-chatbot">${escapeHtml(chatbotName)}</div>
      </div>
      <div class="config-arrow">&#9654;</div>
    `;

    li.addEventListener("click", () => {
      const message = config.template.replace("{URL}", currentUrl);
      chrome.runtime.sendMessage({
        action: "openChatbot",
        configName: config.name,
        chatbotId: config.chatbotId,
        message,
        accountIndex: config.accountIndex,
      });
      window.close();
    });

    list.appendChild(li);
  }

  content.innerHTML = "";
  content.appendChild(list);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

init();
