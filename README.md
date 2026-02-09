# Watson the Web

A Chrome extension (Manifest V3) that sends the current tab's URL to an AI chatbot with a pre-configured prompt template. Define configurations that match URL patterns, pick a chatbot, and open a new chat with your prompt already filled in.

## Features

- **URL-aware configurations** — Define glob patterns to match specific sites (e.g. YouTube watch pages) or all pages. The popup only shows configurations relevant to the current tab.
- **Built-in chatbot support** — Ships with ChatGPT, Gemini, and Claude. Each has pre-configured new-chat URLs and input element selectors.
- **Custom chatbots** — Add any web-based AI chat by providing a URL and CSS selector for the input element.
- **Prompt templates** — Write templates with `{URL}` as a placeholder, replaced at runtime with the current tab's URL.
- **Account switching** — Gemini-style multi-account support via URL patterns like `/u/{ACCOUNT}/app`.
- **Badge count** — The extension icon displays a number badge showing how many configurations match the current tab's URL, updating as you navigate or switch tabs.
- **Default configurations** — One example configuration ships out of the box so the extension works immediately after install.

## How It Works

1. Click the extension icon to open the **popup**.
2. The popup reads the current tab's URL and loads all configurations from storage.
3. Configurations whose URL filter matches the current tab are displayed as a clickable list.
4. Clicking a configuration sends a message to the **background service worker**.
5. The service worker resolves the chatbot URL (inserting an account index if configured), opens a new tab, and stores the pending prompt fill.
6. When the chatbot tab finishes loading (`chrome.tabs.onUpdated` with `status: "complete"`), the service worker injects a fill script via `chrome.scripting.executeScript`.
7. The injected script polls for the chatbot's input element (up to 10 seconds, checking every 300ms), then fills it using a multi-strategy approach:
   - **`<textarea>` / `<input>`**: sets `.value` and dispatches an `input` event.
   - **contenteditable elements**: attempts `document.execCommand("insertText")`, falling back to setting `textContent` and dispatching an `input` event.

## File Structure

```
manifest.json                  MV3 extension manifest
background.js                  Service worker (ES module) — message handling,
                               tab creation, script injection
popup.html / popup.js / popup.css
                               Extension popup — shows matching configs
options.html / options.js / options.css
                               Settings page — CRUD for configs and custom chatbots
shared/
  chatbots.js                  Built-in chatbot definitions and helpers
  storage.js                   chrome.storage.local wrapper with full CRUD
  url-matcher.js               Glob-to-regex URL pattern matching
icons/
  icon16.png                   Extension icons (atom diagram)
  icon48.png
  icon128.png
```

## Architecture

### Shared Modules (`shared/`)

Three ES modules imported by the popup, options page, and service worker.

**`url-matcher.js`** converts user-friendly glob patterns into regular expressions:

| Pattern | Matches |
|---------|---------|
| `**` | Any characters (including `/`) |
| `*` | Any characters except `/` |

All other characters (including `?`) are treated as literals so that query strings can be expressed naturally. Matching is case-insensitive.

**`chatbots.js`** exports the `BUILT_IN_CHATBOTS` array and two helper functions:

- `resolveChatbotUrl(chatbot, accountIndex)` — Returns the chatbot's new-chat URL, substituting `{ACCOUNT}` with the account index when account switching is configured.
- `findChatbot(chatbotId, customChatbots)` — Looks up a chatbot by ID across both built-in and custom chatbot lists.

**`storage.js`** wraps `chrome.storage.local` with async CRUD functions for both configurations and custom chatbots. It also handles first-run initialization, seeding three default configurations.

### Service Worker (`background.js`)

An ES module service worker that:

1. Calls `initializeDefaults()` on `chrome.runtime.onInstalled` to seed default data.
2. Maintains a badge on the extension icon showing the number of matching configurations for the active tab. Listens for `chrome.tabs.onActivated` (tab switch), `chrome.tabs.onUpdated` (URL change), and `chrome.storage.onChanged` (configuration edits) to keep the badge current.
3. Listens for `openChatbot` messages from the popup. On receipt, it resolves the chatbot URL, creates a new tab, and stores the tab ID in a `pendingFills` map.
4. Listens for `chrome.tabs.onUpdated`. When a pending tab completes loading, it injects the `fillPrompt` function via `chrome.scripting.executeScript` with the prompt text and CSS selector as arguments.
5. Cleans up the pending map when tabs are closed before loading (`chrome.tabs.onRemoved`).

The `fillPrompt` function is self-contained (no imports) because it runs in the target page's context. It polls for the input element, then uses the appropriate fill strategy based on element type.

### Popup (`popup.html`)

A 320px-wide panel that:

- Queries the active tab's URL via `chrome.tabs.query`.
- Loads all configurations and filters to those that are enabled and whose URL filter matches.
- Renders each match as a clickable list item showing the config name and chatbot name.
- On click, substitutes `{URL}` into the template and sends the `openChatbot` message to the service worker.
- Shows contextual empty states: a welcome/setup prompt if no configurations exist at all, or "No matching configurations" if none match the current page.
- Includes a "Manage configurations" link that opens the options page.

### Options Page (`options.html`)

A full-page settings UI with two sections:

**Configurations** — A table listing all configurations (name, chatbot, URL filter, enabled status) with Edit and Delete actions. The "Add Configuration" button reveals an inline form with fields for:

| Field | Description |
|-------|-------------|
| Name | Display name for the configuration |
| Chatbot | Dropdown of built-in + custom chatbots |
| URL Filter | Glob pattern to match tab URLs |
| Template | Prompt text with `{URL}` placeholder |
| Account Index | Shown only when the selected chatbot supports account switching |
| Enabled | Toggle to activate/deactivate without deleting |

**Custom Chatbots** — A table of user-defined chatbots (name, URL) with Edit and Delete actions. The form collects:

| Field | Description |
|-------|-------------|
| Name | Display name |
| New Chat URL | URL that opens a fresh chat session |
| Input CSS Selector | Selector for the text input element on the chat page |
| Supports Account Switching | Checkbox; reveals the account URL pattern field |
| Account URL Pattern | URL template with `{ACCOUNT}` placeholder |

Both forms support add and edit modes, with the same form pre-filled for edits. Deletes require confirmation. The chatbot dropdown in the configuration form updates dynamically when custom chatbots are added or removed.

## Data Model

### Configuration

```javascript
{
  id: "uuid-string",
  name: "YouTube Summary",
  chatbotId: "gemini",
  urlFilter: "*://*.youtube.com/watch*",
  template: "Summarize this YouTube video in detail: {URL}",
  accountIndex: null,
  enabled: true
}
```

### Chatbot (built-in or custom)

```javascript
{
  id: "gemini",
  name: "Gemini",
  newChatUrl: "https://gemini.google.com/app",
  inputSelector: ".ql-editor, div[contenteditable=\"true\"]",
  supportsAccountSwitching: true,
  accountUrlPattern: "https://gemini.google.com/u/{ACCOUNT}/app",
  builtIn: true
}
```

## Built-in Chatbots

| Chatbot | New Chat URL | Input Selector | Account Switching |
|---------|-------------|----------------|-------------------|
| ChatGPT | `https://chatgpt.com/` | `#prompt-textarea` | No |
| Gemini | `https://gemini.google.com/app` | `.ql-editor, div[contenteditable="true"]` | Yes (`/u/{N}/app`) |
| Claude | `https://claude.ai/new` | `div.ProseMirror[contenteditable="true"]` | No |

## Default Configurations

| Name | Chatbot | URL Filter | Template |
|------|---------|-----------|----------|
| YouTube Summary | Gemini | `*://*.youtube.com/watch*` | Summarize this YouTube video in detail: {URL} |
| Summarize Article | ChatGPT | `*://*/*` | Please read and summarize this article: {URL} |
| Explain This Page | Claude | `*://*/*` | Please explain what this page is about: {URL} |

## Permissions

| Permission | Reason |
|-----------|--------|
| `activeTab` | Read the current tab's URL in the popup |
| `tabs` | Query tab info and listen for tab load events |
| `storage` | Persist configurations and custom chatbots |
| `scripting` | Inject the prompt-fill script into chatbot pages |
| `<all_urls>` (host) | Inject scripts into any domain, including user-defined custom chatbot sites |

## Installation

1. Clone or download this repository.
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the repository directory.
5. The Watson the Web icon appears in the toolbar. Click it on any page to see matching configurations.

## Development

The extension is plain JavaScript with ES modules — no build step, no dependencies. Edit any file and reload the extension from `chrome://extensions` to pick up changes. For service worker changes, click the "Update" button on the extension card. For popup/options changes, simply re-open the popup or refresh the options page.
