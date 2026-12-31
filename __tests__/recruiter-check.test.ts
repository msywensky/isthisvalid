import { validateEmailLocal } from "../src/lib/email-validator";
import {
  buildRecruiterResult,
  cleanClaudeFlags,
  getLinkFindings,
  getSenderFindings,
  isCompanyLookalike,
  parseSenderEmail,
  RECRUITER_FLAGS,
  type RecruiterFlagId,
} from "../src/lib/recruiter-check";

/** Findings with placeholder reasons, for scoring tests. */
function found(...ids: RecruiterFlagId[]) {
  return ids.map((id) => ({ id, reason: "Because." }));
}

function sender(
  address: string,
  { company = "", hasMx = true, isOldDomain = true } = {} as {
    company?: string;
    hasMx?: boolean | null;
    isOldDomain?: boolean | null;
  },
) {
  return getSenderFindings({
    email: validateEmailLocal(address),
    company,
    hasMx,
    isOldDomain,
  });
}
const senderIds = (...args: Parameters<typeof sender>) =>
  sender(...args).findings.map((f) => f.id);

describe("parseSenderEmail", () => {
  test.each([
    ["Jo@Example.com ", "jo@example.com"],
    ["Jo Lee <Jo.Lee@Example.com>", "jo.lee@example.com"],
    ["not an email", "not an email"],
  ])("%s → %s", (raw, expected) => {
    expect(parseSenderEmail(raw)).toBe(expected);
  });
});

describe("getSenderFindings", () => {
  test("ordinary company domain has no findings", () => {
    expect(sender("jo@example.com")).toEqual({ findings: [], unchecked: [] });
  });

  test("free provider gets one flag and no 'unchecked' notes", () => {
    const r = sender("jo@gmail.com", { hasMx: null, isOldDomain: null });
    expect(r.findings.map((f) => f.id)).toEqual(["free_email_provider"]);
    expect(r.unchecked).toEqual([]);
  });

  test("disposable domain", () => {
    expect(senderIds("jo@mailinator.com")).toEqual(["disposable_sender"]);
  });

  test("[Regression] gmial.com is a lookalike, not disposable", () => {
    // It is on the disposable list too, which would hide the real problem.
    const r = sender("jo@gmial.com");
    expect(r.findings.map((f) => f.id)).toEqual(["lookalike_domain"]);
    expect(r.findings[0].reason).toContain("gmail.com");
  });

  test.each(["jo@paypa1.com", "jo@amazon-jobs-hr.com"])(
    "known brand imitation: %s",
    (address) => {
      expect(senderIds(address)).toEqual(["lookalike_domain"]);
    },
  );

  test("real careers domains are not imitations", () => {
    expect(senderIds("jo@amazon.jobs", { company: "Amazon" })).toEqual([]);
    expect(senderIds("jo@metacareers.com", { company: "Meta" })).toEqual([]);
  });

  test("new domain and missing mail server", () => {
    expect(
      senderIds("jo@example.com", { hasMx: false, isOldDomain: false }),
    ).toEqual(["new_domain", "no_mail_server"]);
  });

  test("a failed lookup is reported as unchecked, never as a flag", () => {
    expect(
      sender("jo@example.com", { hasMx: null, isOldDomain: null }),
    ).toEqual({ findings: [], unchecked: ["domain_age", "mail_server"] });
  });
});

describe("isCompanyLookalike", () => {
  test.each([
    ["pfizer-careers.com", "Pfizer"],
    ["pfizerhr.com", "Pfizer Inc."],
    ["jobs-acmewidgets.com", "Acme Widgets, LLC"],
    ["mail.acme-hiring-team.com", "ACME"],
  ])("%s for %s", (domain, company) => {
    expect(isCompanyLookalike(domain, company)).toBe(true);
  });

  test.each([
    ["pfizer.com", "Pfizer"],
    ["careers.pfizer.com", "Pfizer"],
    ["acmehealth.com", "Acme"], // not a hiring word
    ["example-staffing.com", "Pfizer"], // an outside agency
    ["pfizer-careers.com", ""],
    ["hr.com", "HR"], // too short to compare
  ])("not %s for %s", (domain, company) => {
    expect(isCompanyLookalike(domain, company)).toBe(false);
  });

  test("a careers-style domain alone stays below High", () => {
    const { findings } = sender("jo@acmecareers.com", { company: "Acme" });
    expect(buildRecruiterResult({ findings }).cautionLevel).toBe("moderate");
  });
});

describe("getLinkFindings", () => {
  test("no links, or ordinary links", () => {
    expect(getLinkFindings("See you Tuesday.")).toEqual([]);
    expect(
      getLinkFindings("Apply at https://www.example.com/jobs/123"),
    ).toEqual([]);
  });

  test("[Regression] a bad link that scores 80 locally is still flagged", () => {
    const [finding] = getLinkFindings(
      "Verify at http://secure-login-verify.xyz/account today",
    );
    expect(finding.id).toBe("suspicious_link");
    expect(finding.reason).toContain("secure-login-verify.xyz");
  });

  test("several bad links make one finding", () => {
    const findings = getLinkFindings(
      "http://a-verify.xyz/login or http://b-verify.xyz/login",
    );
    expect(findings).toHaveLength(1);
    expect(findings[0].reason).toContain("and 1 more");
  });
});

describe("cleanClaudeFlags", () => {
  const message = "Please   send your\nID today.  It’s urgent.";
  const flag = (id: string, quote?: string | null) => ({
    id,
    reason: "Because.",
    quote,
  });

  test("keeps a quote that matches apart from case, spacing and quote marks", () => {
    expect(
      cleanClaudeFlags(
        [
          flag("sensitive_info_request", "send your id"),
          flag("urgency_or_pressure", "It's urgent"),
        ],
        message,
      ).map((f) => f.quote),
    ).toEqual(["send your id", "It's urgent"]);
  });

  test("drops an invented quote but keeps the flag", () => {
    const [f] = cleanClaudeFlags(
      [flag("sensitive_info_request", "wire me $500")],
      message,
    );
    expect(f).toEqual({ id: "sensitive_info_request", reason: "Because." });
  });

  test("drops unknown, inherited, duplicate and code-owned ids", () => {
    const ids = cleanClaudeFlags(
      [
        flag("made_up"),
        flag("toString"),
        flag("new_domain"),
        flag("refuses_phone_call"),
        flag("refuses_phone_call"),
      ],
      message,
    ).map((f) => f.id);
    expect(ids).toEqual(["refuses_phone_call"]);
  });
});

describe("buildRecruiterResult", () => {
  test("no findings: low, and never presented as safe", () => {
    const r = buildRecruiterResult({ findings: [] });
    expect(r).toMatchObject({ riskScore: 0, cautionLevel: "low", flags: [] });
    expect(r.summary).toContain("doesn't prove");
    expect(r.nextSteps).toHaveLength(1);
    expect(r.nextSteps[0]).toContain("confirm the role");
  });

  test.each<[number, string, RecruiterFlagId[]]>([
    [25, "low", ["moves_to_chat_app"]],
    [30, "moderate", ["new_domain"]],
    [55, "moderate", ["new_domain", "moves_to_chat_app"]],
    [60, "high", ["payment_or_check_request"]],
    [100, "high", ["payment_or_check_request", "sensitive_info_request"]],
  ])("scores %i as %s", (score, level, ids) => {
    const r = buildRecruiterResult({ findings: found(...ids) });
    expect([r.riskScore, r.cautionLevel]).toEqual([score, level]);
  });

  test("no named firm only counts when the address doesn't identify the sender", () => {
    const score = (...ids: RecruiterFlagId[]) => {
      const r = buildRecruiterResult({ findings: found(...ids) });
      return [r.riskScore, r.cautionLevel];
    };
    expect(score("free_email_provider")).toEqual([10, "low"]);
    // From a work address, the domain already says who they work for.
    expect(score("no_affiliation_given")).toEqual([0, "low"]);
    expect(score("free_email_provider", "no_affiliation_given")).toEqual([
      30,
      "moderate",
    ]);
    expect(score("disposable_sender", "no_affiliation_given")).toEqual([
      60,
      "high",
    ]);
  });

  test("a free email address suggests confirming through LinkedIn", () => {
    const r = buildRecruiterResult({ findings: found("free_email_provider") });
    // Not through a link from the sender, who could point to the real person.
    expect(r.nextSteps[0]).toMatch(/LinkedIn profile, find it yourself/);
  });

  test("a missing affiliation is about the recruiter's firm, not the client", () => {
    const r = buildRecruiterResult({
      findings: found("no_affiliation_given", "free_email_provider"),
    });
    expect(r.flags[0].title).toBe("Doesn't say who they work for");
    expect(r.nextSteps[0]).toContain("recruiting firm");
    // Agency recruiters rarely name the client, so no step may depend on it.
    expect(r.nextSteps.join(" ")).not.toMatch(/company name|requisition/i);
  });

  test("a domain mismatch isn't counted on top of a free or lookalike domain", () => {
    for (const id of ["free_email_provider", "lookalike_domain"] as const) {
      const r = buildRecruiterResult({
        findings: found(id, "company_domain_mismatch"),
      });
      expect(r.flags.map((f) => f.id)).toEqual([id]);
    }
    expect(
      buildRecruiterResult({ findings: found("company_domain_mismatch") })
        .riskScore,
    ).toBe(15);
  });

  test("strongest signals first; at most three steps, unique, plus verification", () => {
    const r = buildRecruiterResult({
      findings: found(
        "urgency_or_pressure",
        "new_domain",
        "no_mail_server",
        "payment_or_check_request",
        "upsell_funnel",
      ),
    });
    expect(r.flags[0].id).toBe("payment_or_check_request");
    expect(r.nextSteps).toHaveLength(4);
    expect(new Set(r.nextSteps).size).toBe(4);
    expect(r.nextSteps.at(-1)).toContain("confirm the role");
  });

  test("our own wording never accuses anyone", () => {
    const ids = Object.keys(RECRUITER_FLAGS) as RecruiterFlagId[];
    const copy = ids.flatMap((id) => {
      const r = buildRecruiterResult({ findings: found(id) });
      const { title, nextStep } = RECRUITER_FLAGS[id];
      return [title, nextStep, r.summary, ...r.nextSteps];
    });
    expect(copy.join(" ")).not.toMatch(/scam|fraud|fake/i);
  });
});
