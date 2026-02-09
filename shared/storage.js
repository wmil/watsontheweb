/**
 * Wrapper around chrome.storage.local for configurations and custom chatbots.
 */

const CONFIGS_KEY = "configurations";
const CUSTOM_CHATBOTS_KEY = "customChatbots";
const INITIALIZED_KEY = "initialized";

// ── Configurations ──────────────────────────────────────────────

export async function getConfigurations() {
  const result = await chrome.storage.local.get(CONFIGS_KEY);
  return result[CONFIGS_KEY] || [];
}

export async function saveConfigurations(configs) {
  await chrome.storage.local.set({ [CONFIGS_KEY]: configs });
}

export async function addConfiguration(config) {
  const configs = await getConfigurations();
  configs.push(config);
  await saveConfigurations(configs);
  return config;
}

export async function updateConfiguration(id, updates) {
  const configs = await getConfigurations();
  const index = configs.findIndex((c) => c.id === id);
  if (index === -1) throw new Error(`Configuration not found: ${id}`);
  configs[index] = { ...configs[index], ...updates };
  await saveConfigurations(configs);
  return configs[index];
}

export async function deleteConfiguration(id) {
  const configs = await getConfigurations();
  await saveConfigurations(configs.filter((c) => c.id !== id));
}

// ── Custom Chatbots ─────────────────────────────────────────────

export async function getCustomChatbots() {
  const result = await chrome.storage.local.get(CUSTOM_CHATBOTS_KEY);
  return result[CUSTOM_CHATBOTS_KEY] || [];
}

export async function saveCustomChatbots(chatbots) {
  await chrome.storage.local.set({ [CUSTOM_CHATBOTS_KEY]: chatbots });
}

export async function addCustomChatbot(chatbot) {
  const chatbots = await getCustomChatbots();
  chatbots.push(chatbot);
  await saveCustomChatbots(chatbots);
  return chatbot;
}

export async function updateCustomChatbot(id, updates) {
  const chatbots = await getCustomChatbots();
  const index = chatbots.findIndex((c) => c.id === id);
  if (index === -1) throw new Error(`Custom chatbot not found: ${id}`);
  chatbots[index] = { ...chatbots[index], ...updates };
  await saveCustomChatbots(chatbots);
  return chatbots[index];
}

export async function deleteCustomChatbot(id) {
  const chatbots = await getCustomChatbots();
  await saveCustomChatbots(chatbots.filter((c) => c.id !== id));
}

// ── Initialization with defaults ────────────────────────────────

const DEFAULT_CONFIGURATIONS = [
  {
    id: "default-youtube-summary",
    name: "YouTube Summary",
    chatbotId: "gemini",
    urlFilter: "*://*.youtube.com/watch*",
    template: "Summarize this YouTube video in detail: {URL}",
    accountIndex: null,
    enabled: true,
  },
  {
    id: "default-summarize-article",
    name: "Summarize Article",
    chatbotId: "chatgpt",
    urlFilter: "*://*/*",
    template: "Please read and summarize this article: {URL}",
    accountIndex: null,
    enabled: true,
  },
  {
    id: "default-explain-page",
    name: "Explain This Page",
    chatbotId: "claude",
    urlFilter: "*://*/*",
    template: "Please explain what this page is about: {URL}",
    accountIndex: null,
    enabled: true,
  },
];

export async function initializeDefaults() {
  const result = await chrome.storage.local.get(INITIALIZED_KEY);
  if (result[INITIALIZED_KEY]) return;

  await saveConfigurations(DEFAULT_CONFIGURATIONS);
  await saveCustomChatbots([]);
  await chrome.storage.local.set({ [INITIALIZED_KEY]: true });
}
