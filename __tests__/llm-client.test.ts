/**
 * Unit tests for src/lib/llm-client.ts
 *
 * The Anthropic SDK is mocked, so no network or API key is needed. Env vars are
 * read at module load, so each test loads a fresh copy of the module.
 */

const mockCreate = jest.fn();

jest.mock("@anthropic-ai/sdk", () => ({
  __esModule: true,
  default: jest.fn(() => ({ messages: { create: mockCreate } })),
  APIError: class APIError extends Error {},
}));

const ORIGINAL_ENV = process.env;

function loadClient(env: Record<string, string> = {}) {
  process.env = { ...ORIGINAL_ENV, ...env };
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("@/lib/llm-client") as typeof import("@/lib/llm-client");
}

const KEY = { ANTHROPIC_API_KEY: "test-key" };
const TEXT = { type: "text", text: ' {"ok":true} ' };
const THINKING = { type: "thinking", thinking: "", signature: "sig" };

function respondWith(content: unknown[], stop_reason = "end_turn") {
  mockCreate.mockResolvedValue({ content, stop_reason });
}

beforeEach(() => {
  mockCreate.mockReset();
  for (const name of Object.keys(ORIGINAL_ENV)) {
    if (name.startsWith("ANTHROPIC_")) delete ORIGINAL_ENV[name];
  }
});

afterAll(() => {
  process.env = ORIGINAL_ENV;
});

describe("callClaude response handling", () => {
  it("returns null without calling the API when no key is set", async () => {
    const { callClaude, isLlmConfigured } = loadClient();
    expect(isLlmConfigured()).toBe(false);
    expect(await callClaude("sys", "msg")).toBeNull();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("returns the trimmed text", async () => {
    respondWith([TEXT]);
    expect(await loadClient(KEY).callClaude("sys", "msg")).toBe('{"ok":true}');
  });

  it("returns the text when a thinking block comes first", async () => {
    respondWith([THINKING, TEXT]);
    expect(await loadClient(KEY).callClaude("sys", "msg")).toBe('{"ok":true}');
  });

  it("throws when thinking uses the whole token budget", async () => {
    respondWith([THINKING], "max_tokens");
    await expect(loadClient(KEY).callClaude("sys", "msg")).rejects.toThrow(
      "max_tokens",
    );
  });

  it("throws on a refusal, even one with partial text", async () => {
    respondWith([TEXT], "refusal");
    await expect(loadClient(KEY).callClaude("sys", "msg")).rejects.toThrow(
      "refusal",
    );
  });

  it("warns but still returns text that was cut off", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    respondWith([TEXT], "max_tokens");
    expect(await loadClient(KEY).callClaude("sys", "msg")).toBe('{"ok":true}');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("cut off"));
    warn.mockRestore();
  });
});

describe("callClaude request settings", () => {
  async function requestFor(env: Record<string, string>) {
    respondWith([TEXT]);
    await loadClient({ ...KEY, ...env }).callClaude("sys", "msg");
    return mockCreate.mock.calls[0][0];
  }

  it("defaults to Haiku 5.5 with 2048 tokens and no effort", async () => {
    const req = await requestFor({});
    expect(req.model).toBe("claude-haiku-5-5");
    expect(req.max_tokens).toBe(2048);
    expect(req).not.toHaveProperty("output_config");
  });

  it("applies the model, token and effort overrides", async () => {
    const req = await requestFor({
      ANTHROPIC_MODEL: "claude-sonnet-5-6",
      ANTHROPIC_MAX_TOKENS: "4096",
      ANTHROPIC_EFFORT: "low",
    });
    expect(req.model).toBe("claude-sonnet-5-6");
    expect(req.max_tokens).toBe(4096);
    expect(req.output_config).toEqual({ effort: "low" });
  });

  it("ignores an unrecognised effort", async () => {
    const req = await requestFor({ ANTHROPIC_EFFORT: "turbo" });
    expect(req).not.toHaveProperty("output_config");
  });
});

describe("getModelLabel", () => {
  it.each([
    ["claude-haiku-5-5", "Claude Haiku 5.5"],
    ["claude-sonnet-5-6", "Claude Sonnet 5.6"],
    ["claude-haiku-4-5-20251001", "Claude Haiku 4.5"],
  ])("labels %s as %s", (model, label) => {
    expect(loadClient({ ANTHROPIC_MODEL: model }).getModelLabel()).toBe(label);
  });
});
