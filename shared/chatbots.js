/**
 * Built-in chatbot definitions.
 */
export const BUILT_IN_CHATBOTS = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    newChatUrl: "https://chatgpt.com/",
    inputSelector: "#prompt-textarea",
    supportsAccountSwitching: false,
    accountUrlPattern: null,
    builtIn: true,
  },
  {
    id: "gemini",
    name: "Gemini",
    newChatUrl: "https://gemini.google.com/app",
    inputSelector: '.ql-editor, div[contenteditable="true"]',
    supportsAccountSwitching: true,
    accountUrlPattern: "https://gemini.google.com/u/{ACCOUNT}/app",
    builtIn: true,
  },
  {
    id: "claude",
    name: "Claude",
    newChatUrl: "https://claude.ai/new",
    inputSelector: 'div.ProseMirror[contenteditable="true"]',
    supportsAccountSwitching: false,
    accountUrlPattern: null,
    builtIn: true,
  },
];

/**
 * Resolve the URL for a chatbot, inserting the account index if applicable.
 */
export function resolveChatbotUrl(chatbot, accountIndex) {
  if (
    chatbot.supportsAccountSwitching &&
    accountIndex != null &&
    chatbot.accountUrlPattern
  ) {
    return chatbot.accountUrlPattern.replace("{ACCOUNT}", String(accountIndex));
  }
  return chatbot.newChatUrl;
}

/**
 * Find a chatbot by ID from a combined list of built-in and custom chatbots.
 */
export function findChatbot(chatbotId, customChatbots = []) {
  return (
    BUILT_IN_CHATBOTS.find((c) => c.id === chatbotId) ||
    customChatbots.find((c) => c.id === chatbotId) ||
    null
  );
}
