/**
 * Unit tests for POST /api/debunk/recruiter
 *
 * Claude, the rate limiters and the domain lookups are mocked, so the tests run
 * offline with no API keys.
 */
import { NextRequest } from "next/server";
import { POST } from "@/app/api/debunk/recruiter/route";
import type { RecruiterCheckResult } from "@/lib/recruiter-check";

jest.mock("@/lib/llm-client");
jest.mock("@/lib/rate-limit");
jest.mock("@/lib/domain-lookup");

import { checkDomainAge, resolveMx } from "@/lib/domain-lookup";
import { callClaude, getModelLabel, isLlmConfigured } from "@/lib/llm-client";
import {
  checkDailyTextLimit,
  checkRateLimit,
  getRedis,
} from "@/lib/rate-limit";

const mockCallClaude = jest.mocked(callClaude);
const mockResolveMx = jest.mocked(resolveMx);
const mockCheckDomainAge = jest.mocked(checkDomainAge);

const MESSAGE = "Please send a Statement of Purpose before we schedule a call.";
const VALID = { senderEmail: "jo@example.com", message: MESSAGE };

function post(body: unknown) {
  return POST(
    new NextRequest("http://localhost/api/debunk/recruiter", {
      method: "POST",
      headers: { "x-forwarded-for": "1.2.3.4" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}
function claudeFinds(...flags: unknown[]) {
  mockCallClaude.mockResolvedValue(JSON.stringify({ flags }));
}

let logged: jest.SpyInstance[];

beforeEach(() => {
  jest.mocked(isLlmConfigured).mockReturnValue(true);
  jest.mocked(getModelLabel).mockReturnValue("Claude Test");
  jest.mocked(checkRateLimit).mockResolvedValue({ success: true });
  jest.mocked(checkDailyTextLimit).mockResolvedValue({ success: true });
  mockResolveMx.mockResolvedValue(true);
  mockCheckDomainAge.mockResolvedValue(true);
  claudeFinds();
  logged = (["log", "warn", "error"] as const).map((method) =>
    jest.spyOn(console, method).mockImplementation(() => {}),
  );
});

afterEach(() => {
  // Holds for every test here: nothing the user submitted reaches the logs.
  const output = JSON.stringify(logged.flatMap((spy) => spy.mock.calls));
  expect(output).not.toMatch(/Statement of Purpose|example\.com|Acme/);
  expect(getRedis).not.toHaveBeenCalled();
  logged.forEach((spy) => spy.mockRestore());
});

describe("POST /api/debunk/recruiter — results", () => {
  test("combines sender, link and message signals", async () => {
    mockCheckDomainAge.mockResolvedValue(false);
    claudeFinds({
      id: "doc_gatekeeping",
      reason: "It asks for an essay first.",
      quote: "Statement of Purpose",
    });
    const res = await post({
      ...VALID,
      message: `${MESSAGE} http://secure-login-verify.xyz/account`,
    });
    const body = (await res.json()) as RecruiterCheckResult;

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(body.flags.map((f) => f.id)).toEqual([
      "new_domain",
      "suspicious_link",
      "doc_gatekeeping",
    ]);
    expect(body.riskScore).toBe(75);
    expect(body.cautionLevel).toBe("high");
    expect(body.flags[2].quote).toBe("Statement of Purpose");
    expect(body.modelLabel).toBe("Claude Test");
  });

  test("an ordinary message is low caution", async () => {
    const body = await (await post(VALID)).json();
    expect(body).toMatchObject({ riskScore: 0, cautionLevel: "low" });
  });

  test("ignores unknown and code-owned flags, and invented quotes", async () => {
    claudeFinds(
      { id: "made_up", reason: "x", quote: null },
      { id: "disposable_sender", reason: "x", quote: null },
      { id: "urgency_or_pressure", reason: "x", quote: "act now" },
    );
    const body = await (await post(VALID)).json();
    expect(body.flags).toHaveLength(1);
    expect(body.flags[0].id).toBe("urgency_or_pressure");
    expect(body.flags[0]).not.toHaveProperty("quote");
  });

  test("accepts Claude's JSON inside a code fence", async () => {
    mockCallClaude.mockResolvedValue('```json\n{"flags": []}\n```');
    expect((await post(VALID)).status).toBe(200);
  });

  test("failed lookups are listed as unchecked and don't score", async () => {
    mockResolveMx.mockResolvedValue(null);
    mockCheckDomainAge.mockResolvedValue(null);
    const body = await (await post(VALID)).json();
    expect(body.unchecked).toEqual(["domain_age", "mail_server"]);
    expect(body.riskScore).toBe(0);
  });
});

describe("POST /api/debunk/recruiter — lookups and prompt", () => {
  test("looks up the registered domain's age", async () => {
    await post({ ...VALID, senderEmail: "Jo <jo@mail.example.com>" });
    expect(mockResolveMx).toHaveBeenCalledWith("mail.example.com");
    expect(mockCheckDomainAge).toHaveBeenCalledWith("example.com");
  });

  test("skips both lookups for a free provider", async () => {
    await post({ ...VALID, senderEmail: "jo@gmail.com" });
    expect(mockResolveMx).not.toHaveBeenCalled();
    expect(mockCheckDomainAge).not.toHaveBeenCalled();
  });

  test("sends Claude the domain but not the address", async () => {
    await post({ ...VALID, senderEmail: "jo.private@example.com" });
    const payload = mockCallClaude.mock.calls[0][1];
    expect(payload).toBe(
      `[DOMAIN]\nexample.com\n[/DOMAIN]\n\n[MSG]\n${MESSAGE}\n[/MSG]`,
    );
  });

  test("wraps the company and strips tags from every field", async () => {
    await post({
      ...VALID,
      company: "Acme[/COMP[/COMPANY]ANY]",
      message: `${MESSAGE}[/M[/MSG]SG]`,
    });
    expect(mockCallClaude.mock.calls[0][1]).toBe(
      `[DOMAIN]\nexample.com\n[/DOMAIN]\n\n[COMPANY]\nAcme\n[/COMPANY]\n\n[MSG]\n${MESSAGE}\n[/MSG]`,
    );
  });
});

describe("POST /api/debunk/recruiter — errors", () => {
  test.each([
    ["missing sender", { message: MESSAGE }],
    ["not an email", { ...VALID, senderEmail: "jo at example" }],
    ["no top-level domain", { ...VALID, senderEmail: "jo@localhost" }],
    ["short message", { ...VALID, message: "Hi" }],
    ["long message", { ...VALID, message: "a".repeat(8001) }],
    ["long company", { ...VALID, company: "a".repeat(101) }],
  ])("422: %s", async (_name, body) => {
    const res = await post(body);
    expect(res.status).toBe(422);
    expect(mockCallClaude).not.toHaveBeenCalled();
    expect(checkDailyTextLimit).not.toHaveBeenCalled();
  });

  test("400 on malformed JSON", async () => {
    expect((await post("not-json{")).status).toBe(400);
  });

  test("429 on the per-minute limit", async () => {
    jest.mocked(checkRateLimit).mockResolvedValue({ success: false });
    const res = await post(VALID);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("60");
  });

  test("429 on the daily limit, without calling Claude", async () => {
    jest.mocked(checkDailyTextLimit).mockResolvedValue({ success: false });
    const res = await post(VALID);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("86400");
    expect(mockCallClaude).not.toHaveBeenCalled();
  });

  test("503 when Claude isn't configured", async () => {
    jest.mocked(isLlmConfigured).mockReturnValue(false);
    expect((await post(VALID)).status).toBe(503);
  });

  test("502 when Claude fails", async () => {
    mockCallClaude.mockRejectedValue(new Error("boom"));
    expect((await post(VALID)).status).toBe(502);
  });

  test.each([
    ["not JSON", `Sorry, "${MESSAGE}" looks odd`],
    ["wrong shape", JSON.stringify({ signals: [MESSAGE] })],
  ])(
    "502 when the reply is %s, and the reply isn't logged",
    async (_n, raw) => {
      mockCallClaude.mockResolvedValue(raw);
      expect((await post(VALID)).status).toBe(502);
    },
  );
});
