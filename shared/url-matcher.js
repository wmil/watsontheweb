/**
 * Convert a user-friendly glob pattern to a RegExp.
 *
 * Supported syntax:
 *   *   - matches any characters except /
 *   **  - matches any characters including /
 *   ?   - matches a single character
 *
 * All other regex special characters are escaped.
 *
 * Example: "*://*.youtube.com/watch*" matches
 *          "https://www.youtube.com/watch?v=abc123"
 */
export function globToRegex(pattern) {
  let i = 0;
  let regex = "^";

  while (i < pattern.length) {
    const ch = pattern[i];

    if (ch === "*" && pattern[i + 1] === "*") {
      regex += ".*";
      i += 2;
    } else if (ch === "*") {
      regex += "[^/]*";
      i++;
    } else if (ch === "?") {
      regex += ".";
      i++;
    } else if ("\\^$.|+()[]{}".includes(ch)) {
      regex += "\\" + ch;
      i++;
    } else {
      regex += ch;
      i++;
    }
  }

  regex += "$";
  return new RegExp(regex, "i");
}

/**
 * Test whether a URL matches a glob pattern.
 */
export function urlMatchesPattern(url, pattern) {
  return globToRegex(pattern).test(url);
}
