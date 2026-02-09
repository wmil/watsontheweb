/**
 * Convert a user-friendly glob pattern to a RegExp.
 *
 * Supported syntax:
 *   **  - matches any characters (including /)
 *   *   - matches any characters except /
 *
 * All other characters (including ?) are treated as literals so that
 * query strings like ?v=abc can be expressed naturally.
 *
 * Example: "*://*.youtube.com/watch?v=*" matches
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
    } else if ("\\^$.?|+()[]{}".includes(ch)) {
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
