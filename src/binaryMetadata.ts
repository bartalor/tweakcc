/**
 * Utilities for reading metadata out of Claude Code's JavaScript bundle.
 *
 * These are small, side-effect-free extractors used both by patch application
 * (when writing prompts back) and by the public lib API (when reading prompts
 * out of an installation).
 */

/**
 * Detects if the cli.js content uses Unicode escape sequences for non-ASCII
 * characters. This is common in Bun native executables.
 */
export const detectUnicodeEscaping = (content: string): boolean => {
  const unicodeEscapePattern = /\\u[0-9a-fA-F]{4}/;
  return unicodeEscapePattern.test(content);
};

/**
 * Extracts the BUILD_TIME value from cli.js content.
 * BUILD_TIME is an ISO 8601 timestamp like "2025-12-09T19:43:43Z".
 * Returns undefined if no BUILD_TIME is present in the content.
 */
export const extractBuildTime = (content: string): string | undefined => {
  const match = content.match(
    /\bBUILD_TIME:"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)"/
  );
  return match ? match[1] : undefined;
};
