/**
 * System Prompt Read API
 *
 * Read system prompts as currently embedded in a Claude Code installation.
 *
 * The primary use case is comparing a prompt that is about to be applied
 * against the prompt that is already loaded: if they match, the patch is
 * a no-op and can be skipped.
 *
 * A prompt is only returned for `ids` whose baseline content can be located
 * in the binary. If a prompt has been previously customized (so the regex no
 * longer matches the structural pieces), or the prompt is not present in
 * this Claude Code version, that id is simply omitted from the result.
 */

import { extractBuildTime } from '../binaryMetadata';
import {
  getSystemPromptMatchers,
  preloadStringsFile,
  reconstructContentFromPieces,
} from '../systemPromptSync';
import { readContent } from './content';
import { Installation } from './types';

/**
 * A system prompt as currently present in a Claude Code installation,
 * normalized to the same human-readable form used in tweakcc's prompt
 * markdown files.
 */
export interface BinaryPrompt {
  /** Stable prompt id, matching the `*.md` filename in the prompts repo. */
  id: string;
  /** Human-readable prompt name. */
  name: string;
  /**
   * Prompt body with human-readable placeholder names (e.g.
   * `${REACT_VAR}.createElement`), suitable for diffing against the
   * markdown sources in `system-prompts/`.
   */
  content: string;
}

/**
 * Reads every system prompt currently present in the given Claude Code
 * installation, returned in the same normalized form used by tweakcc's
 * prompt markdown files (placeholders, not minified identifiers).
 *
 * Prompts whose baseline pattern cannot be located in the binary — either
 * because they were already customized or because they do not exist in this
 * CC version — are omitted from the result.
 *
 * @throws If the strings file for `installation.version` cannot be
 *   downloaded (no network, unknown version, etc.).
 */
export async function getPromptsFromBinary(
  installation: Installation
): Promise<BinaryPrompt[]> {
  const content = await readContent(installation);

  const preload = await preloadStringsFile(installation.version);
  if (!preload.success) {
    throw new Error(
      `Failed to load system prompt definitions for Claude Code ${installation.version}: ${preload.errorMessage}`
    );
  }

  const buildTime = extractBuildTime(content);

  const matchers = getSystemPromptMatchers(installation.version, buildTime);
  if (!matchers) {
    return [];
  }

  const results: BinaryPrompt[] = [];
  for (const matcher of matchers) {
    const pattern = new RegExp(matcher.regex, 'si');
    if (!pattern.test(content)) {
      continue;
    }
    results.push({
      id: matcher.id,
      name: matcher.name,
      content: reconstructContentFromPieces(
        matcher.pieces,
        matcher.identifiers,
        matcher.identifierMap
      ).trim(),
    });
  }
  return results;
}
