import {
  getConfigurations,
  addConfiguration,
  updateConfiguration,
  deleteConfiguration,
  getCustomChatbots,
  addCustomChatbot,
  updateCustomChatbot,
  deleteCustomChatbot,
} from "./shared/storage.js";
import { BUILT_IN_CHATBOTS, findChatbot } from "./shared/chatbots.js";

// ── DOM references ──────────────────────────────────

const configsTbody = document.getElementById("configs-tbody");
const configsTable = document.getElementById("configs-table");
const configsEmpty = document.getElementById("configs-empty");
const addConfigBtn = document.getElementById("add-config-btn");
const configFormSection = document.getElementById("config-form-section");
const configFormTitle = document.getElementById("config-form-title");
const configForm = document.getElementById("config-form");
const configIdInput = document.getElementById("config-id");
const configNameInput = document.getElementById("config-name");
const configChatbotSelect = document.getElementById("config-chatbot");
const configUrlFilterInput = document.getElementById("config-url-filter");
const configTemplateInput = document.getElementById("config-template");
const configAccountIndexInput = document.getElementById("config-account-index");
const accountIndexGroup = document.getElementById("account-index-group");
const configEnabledInput = document.getElementById("config-enabled");
const configCancelBtn = document.getElementById("config-cancel");

const chatbotsTbody = document.getElementById("chatbots-tbody");
const chatbotsTable = document.getElementById("chatbots-table");
const chatbotsEmpty = document.getElementById("chatbots-empty");
const addChatbotBtn = document.getElementById("add-chatbot-btn");
const chatbotFormSection = document.getElementById("chatbot-form-section");
const chatbotFormTitle = document.getElementById("chatbot-form-title");
const chatbotForm = document.getElementById("chatbot-form");
const chatbotIdInput = document.getElementById("chatbot-id");
const chatbotNameInput = document.getElementById("chatbot-name");
const chatbotUrlInput = document.getElementById("chatbot-url");
const chatbotSelectorInput = document.getElementById("chatbot-selector");
const chatbotAccountSwitchingInput = document.getElementById("chatbot-account-switching");
const chatbotAccountUrlGroup = document.getElementById("chatbot-account-url-group");
const chatbotAccountUrlPatternInput = document.getElementById("chatbot-account-url-pattern");
const chatbotCancelBtn = document.getElementById("chatbot-cancel");

// ── State ───────────────────────────────────────────

let customChatbots = [];

// ── Init ────────────────────────────────────────────

async function init() {
  customChatbots = await getCustomChatbots();
  await renderConfigs();
  renderChatbots();
  populateChatbotDropdown();
}

// ── Configurations ──────────────────────────────────

async function renderConfigs() {
  const configs = await getConfigurations();
  customChatbots = await getCustomChatbots();

  configsTbody.innerHTML = "";

  if (configs.length === 0) {
    configsTable.hidden = true;
    configsEmpty.hidden = false;
    return;
  }

  configsTable.hidden = false;
  configsEmpty.hidden = true;

  for (const config of configs) {
    const chatbot = findChatbot(config.chatbotId, customChatbots);
    const chatbotName = chatbot ? chatbot.name : config.chatbotId;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(config.name)}</td>
      <td>${escapeHtml(chatbotName)}</td>
      <td><code>${escapeHtml(config.urlFilter)}</code></td>
      <td>${config.enabled ? "Yes" : "No"}</td>
      <td>
        <div class="action-btns">
          <button class="btn btn-sm edit-config-btn" data-id="${config.id}">Edit</button>
          <button class="btn btn-sm btn-danger delete-config-btn" data-id="${config.id}">Delete</button>
        </div>
      </td>
    `;
    configsTbody.appendChild(tr);
  }

  // Bind edit/delete buttons
  configsTbody.querySelectorAll(".edit-config-btn").forEach((btn) => {
    btn.addEventListener("click", () => editConfig(btn.dataset.id));
  });
  configsTbody.querySelectorAll(".delete-config-btn").forEach((btn) => {
    btn.addEventListener("click", () => removeConfig(btn.dataset.id));
  });
}

function populateChatbotDropdown() {
  configChatbotSelect.innerHTML = "";

  const allChatbots = [...BUILT_IN_CHATBOTS, ...customChatbots];
  for (const bot of allChatbots) {
    const opt = document.createElement("option");
    opt.value = bot.id;
    opt.textContent = bot.name + (bot.builtIn ? "" : " (custom)");
    configChatbotSelect.appendChild(opt);
  }
}

function showConfigForm(config = null) {
  configFormSection.hidden = false;
  configFormTitle.textContent = config ? "Edit Configuration" : "Add Configuration";

  if (config) {
    configIdInput.value = config.id;
    configNameInput.value = config.name;
    configChatbotSelect.value = config.chatbotId;
    configUrlFilterInput.value = config.urlFilter;
    configTemplateInput.value = config.template;
    configAccountIndexInput.value = config.accountIndex ?? "";
    configEnabledInput.checked = config.enabled;
  } else {
    configForm.reset();
    configIdInput.value = "";
    configEnabledInput.checked = true;
  }

  updateAccountIndexVisibility();
  configFormSection.scrollIntoView({ behavior: "smooth" });
}

function hideConfigForm() {
  configFormSection.hidden = true;
  configForm.reset();
}

function updateAccountIndexVisibility() {
  const allChatbots = [...BUILT_IN_CHATBOTS, ...customChatbots];
  const selected = allChatbots.find((c) => c.id === configChatbotSelect.value);
  accountIndexGroup.hidden = !(selected && selected.supportsAccountSwitching);
}

addConfigBtn.addEventListener("click", () => showConfigForm());
configCancelBtn.addEventListener("click", hideConfigForm);
configChatbotSelect.addEventListener("change", updateAccountIndexVisibility);

configForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const data = {
    name: configNameInput.value.trim(),
    chatbotId: configChatbotSelect.value,
    urlFilter: configUrlFilterInput.value.trim(),
    template: configTemplateInput.value.trim(),
    accountIndex: configAccountIndexInput.value
      ? parseInt(configAccountIndexInput.value, 10)
      : null,
    enabled: configEnabledInput.checked,
  };

  const existingId = configIdInput.value;

  if (existingId) {
    await updateConfiguration(existingId, data);
  } else {
    data.id = crypto.randomUUID();
    await addConfiguration(data);
  }

  hideConfigForm();
  await renderConfigs();
});

async function editConfig(id) {
  const configs = await getConfigurations();
  const config = configs.find((c) => c.id === id);
  if (config) showConfigForm(config);
}

async function removeConfig(id) {
  if (!confirm("Delete this configuration?")) return;
  await deleteConfiguration(id);
  await renderConfigs();
}

// ── Custom Chatbots ─────────────────────────────────

function renderChatbots() {
  chatbotsTbody.innerHTML = "";

  if (customChatbots.length === 0) {
    chatbotsTable.hidden = true;
    chatbotsEmpty.hidden = false;
    return;
  }

  chatbotsTable.hidden = false;
  chatbotsEmpty.hidden = true;

  for (const bot of customChatbots) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(bot.name)}</td>
      <td><code>${escapeHtml(bot.newChatUrl)}</code></td>
      <td>
        <div class="action-btns">
          <button class="btn btn-sm edit-chatbot-btn" data-id="${bot.id}">Edit</button>
          <button class="btn btn-sm btn-danger delete-chatbot-btn" data-id="${bot.id}">Delete</button>
        </div>
      </td>
    `;
    chatbotsTbody.appendChild(tr);
  }

  chatbotsTbody.querySelectorAll(".edit-chatbot-btn").forEach((btn) => {
    btn.addEventListener("click", () => editChatbot(btn.dataset.id));
  });
  chatbotsTbody.querySelectorAll(".delete-chatbot-btn").forEach((btn) => {
    btn.addEventListener("click", () => removeChatbot(btn.dataset.id));
  });
}

function showChatbotForm(chatbot = null) {
  chatbotFormSection.hidden = false;
  chatbotFormTitle.textContent = chatbot ? "Edit Custom Chatbot" : "Add Custom Chatbot";

  if (chatbot) {
    chatbotIdInput.value = chatbot.id;
    chatbotNameInput.value = chatbot.name;
    chatbotUrlInput.value = chatbot.newChatUrl;
    chatbotSelectorInput.value = chatbot.inputSelector;
    chatbotAccountSwitchingInput.checked = chatbot.supportsAccountSwitching;
    chatbotAccountUrlPatternInput.value = chatbot.accountUrlPattern || "";
  } else {
    chatbotForm.reset();
    chatbotIdInput.value = "";
  }

  updateChatbotAccountUrlVisibility();
  chatbotFormSection.scrollIntoView({ behavior: "smooth" });
}

function hideChatbotForm() {
  chatbotFormSection.hidden = true;
  chatbotForm.reset();
}

function updateChatbotAccountUrlVisibility() {
  chatbotAccountUrlGroup.hidden = !chatbotAccountSwitchingInput.checked;
}

addChatbotBtn.addEventListener("click", () => showChatbotForm());
chatbotCancelBtn.addEventListener("click", hideChatbotForm);
chatbotAccountSwitchingInput.addEventListener("change", updateChatbotAccountUrlVisibility);

chatbotForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const data = {
    name: chatbotNameInput.value.trim(),
    newChatUrl: chatbotUrlInput.value.trim(),
    inputSelector: chatbotSelectorInput.value.trim(),
    supportsAccountSwitching: chatbotAccountSwitchingInput.checked,
    accountUrlPattern: chatbotAccountSwitchingInput.checked
      ? chatbotAccountUrlPatternInput.value.trim() || null
      : null,
    builtIn: false,
  };

  const existingId = chatbotIdInput.value;

  if (existingId) {
    await updateCustomChatbot(existingId, data);
  } else {
    data.id = "custom-" + crypto.randomUUID();
    await addCustomChatbot(data);
  }

  hideChatbotForm();
  customChatbots = await getCustomChatbots();
  renderChatbots();
  populateChatbotDropdown();
});

function editChatbot(id) {
  const chatbot = customChatbots.find((c) => c.id === id);
  if (chatbot) showChatbotForm(chatbot);
}

async function removeChatbot(id) {
  if (!confirm("Delete this custom chatbot?")) return;
  await deleteCustomChatbot(id);
  customChatbots = await getCustomChatbots();
  renderChatbots();
  populateChatbotDropdown();
}

// ── Helpers ─────────────────────────────────────────

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

init();
