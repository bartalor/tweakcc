import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getPromptsFromBinary } from './prompts';
import * as content from './content';
import * as promptSync from '../systemPromptSync';
import type { SystemPromptMatcher } from '../systemPromptSync';
import type { Installation } from './types';

vi.mock('./content', () => ({
  readContent: vi.fn(),
}));

vi.mock('../systemPromptSync', async () => {
  const actual = await vi.importActual('../systemPromptSync');
  return {
    ...actual,
    preloadStringsFile: vi.fn(),
    getSystemPromptMatchers: vi.fn(),
  };
});

const installation: Installation = {
  path: '/fake/cli.js',
  version: '2.1.100',
  kind: 'npm',
};

const makeMatcher = (
  overrides: Partial<SystemPromptMatcher> = {}
): SystemPromptMatcher => ({
  id: 'sample',
  name: 'Sample Prompt',
  description: 'A test prompt',
  regex: 'hello (\\w+) world',
  pieces: ['hello ', ' world'],
  identifiers: [0],
  identifierMap: { '0': 'NAME_VAR' },
  ...overrides,
});

describe('getPromptsFromBinary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(promptSync.preloadStringsFile).mockResolvedValue({
      success: true,
    });
  });

  it('returns prompts whose regex matches the binary content', async () => {
    vi.mocked(content.readContent).mockResolvedValue('hello FOO world');
    vi.mocked(promptSync.getSystemPromptMatchers).mockReturnValue([
      makeMatcher(),
    ]);

    const result = await getPromptsFromBinary(installation);

    expect(result).toEqual([
      { id: 'sample', name: 'Sample Prompt', content: 'hello NAME_VAR world' },
    ]);
  });

  it('omits prompts whose regex does not match the binary content', async () => {
    vi.mocked(content.readContent).mockResolvedValue('something else entirely');
    vi.mocked(promptSync.getSystemPromptMatchers).mockReturnValue([
      makeMatcher(),
    ]);

    const result = await getPromptsFromBinary(installation);

    expect(result).toEqual([]);
  });

  it('returns only the prompts that match when given a mixed set', async () => {
    vi.mocked(content.readContent).mockResolvedValue('hello FOO world');
    vi.mocked(promptSync.getSystemPromptMatchers).mockReturnValue([
      makeMatcher({ id: 'present', name: 'Present' }),
      makeMatcher({
        id: 'absent',
        name: 'Absent',
        regex: 'never gonna give you up',
        pieces: ['never gonna give you up'],
        identifiers: [],
        identifierMap: {},
      }),
    ]);

    const result = await getPromptsFromBinary(installation);

    expect(result.map(p => p.id)).toEqual(['present']);
  });

  it('throws if the strings file cannot be loaded', async () => {
    vi.mocked(content.readContent).mockResolvedValue('irrelevant');
    vi.mocked(promptSync.preloadStringsFile).mockResolvedValue({
      success: false,
      errorMessage: 'network down',
    });

    await expect(getPromptsFromBinary(installation)).rejects.toThrow(
      /network down/
    );
  });

  it('returns [] if matchers are unavailable post-preload', async () => {
    vi.mocked(content.readContent).mockResolvedValue('hello FOO world');
    vi.mocked(promptSync.getSystemPromptMatchers).mockReturnValue(null);

    const result = await getPromptsFromBinary(installation);

    expect(result).toEqual([]);
  });
});
