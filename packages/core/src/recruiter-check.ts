/**
 * Recruiter Check — flags, scoring and wording for suspicious recruiter
 * outreach. Pure TS: the API route does the lookups and the Claude call, then
 * hands the findings here.
 *
 * Claude only reports which signals it sees. The score, caution level, summary
 * and next steps are all built here, so they can't contradict each other and
 * the message being checked can't talk its way to a better result.
 *
 * Wording rule: describe the message, never the person. No "scam", "scammer",
 * "fraud" or "fake" in anything the user sees as a result.
 */
import type { EmailValidationResult } from "./email-validator";
import { extractUrls } from "./input-router";
import {
  checkBrandSquat,
  checkTyposquat,
  getRegisteredDomain,
  validateUrlLocal,
} from "./url-validator";

// ── Flags ──────────────────────────────────────────────────────────────────

interface FlagMeta {
  /** Who may raise it. A "code" flag returned by Claude is ignored. */
  setBy: "claude" | "code";
  points: number;
  title: string;
  nextStep: string;
}

export const RECRUITER_FLAGS = {
  payment_or_check_request: {
    setBy: "claude",
    points: 60,
    title: "Asks you to pay, or to handle a check or money",
    nextStep:
      "Don't pay anything, buy equipment or deposit a check. Employers don't need money from candidates.",
  },
  sensitive_info_request: {
    setBy: "claude",
    points: 60,
    title: "Asks for ID, bank or other sensitive details",
    nextStep:
      "Don't share ID documents, bank details or your Social Security number until you have a signed offer from an employer you've verified.",
  },
  disposable_sender: {
    setBy: "code",
    points: 40,
    title: "Sent from a disposable email address",
    nextStep: "Ask for a reply from their work email address.",
  },
  upsell_funnel: {
    setBy: "claude",
    points: 35,
    title: "Steers you toward a paid service",
    nextStep:
      "Don't buy resume, essay or coaching help a recruiter points you to. Recruiters are paid by the employer.",
  },
  lookalike_domain: {
    setBy: "code",
    points: 30,
    title: "Email domain may imitate another one",
    nextStep:
      "Find the company's website yourself and compare its domain with the sender's.",
  },
  new_domain: {
    setBy: "code",
    points: 30,
    title: "Email domain is less than 30 days old",
    nextStep:
      "Contact the company through its own website before you reply to this address.",
  },
  no_mail_server: {
    setBy: "code",
    points: 30,
    title: "Email domain isn't set up to receive mail",
    nextStep:
      "Contact the company through its own website before you reply to this address.",
  },
  suspicious_link: {
    setBy: "code",
    points: 30,
    title: "Contains a link with warning signs",
    nextStep:
      "Don't open the links until you've run them through our URL tool.",
  },
  prompt_injection: {
    setBy: "claude",
    points: 30,
    title: "Contains text written to influence AI tools",
    nextStep:
      "Don't rely on an AI summary of this message. Parts of it were written to steer one.",
  },
  moves_to_chat_app: {
    setBy: "claude",
    points: 25,
    title: "Moves the conversation to a chat app",
    nextStep: "Stay on email or phone until you've confirmed the employer.",
  },
  text_only_interview: {
    setBy: "claude",
    points: 35,
    title: "Offers an interview or job without a live conversation",
    nextStep: "Ask for a phone or video interview with the hiring manager.",
  },
  doc_gatekeeping: {
    setBy: "claude",
    points: 15,
    title: "Wants written work before a first call",
    nextStep: "Ask for a short call before you write or send anything extra.",
  },
  company_domain_mismatch: {
    setBy: "claude",
    points: 15,
    title: "Email domain doesn't match the company named",
    nextStep:
      "Ask the company, through its own website, whether this person recruits for them.",
  },
  free_email_provider: {
    setBy: "code",
    points: 10,
    title: "Sent from a free email service",
    // "find it yourself": an impersonator would link to the real person's.
    nextStep:
      "Ask for a reply from their work email address. If they have a LinkedIn profile, find it yourself and message them there to confirm they wrote to you.",
  },
  refuses_phone_call: {
    setBy: "claude",
    points: 10,
    title: "Avoids a live call",
    nextStep: "Ask for a short phone or video call.",
  },
  urgency_or_pressure: {
    setBy: "claude",
    points: 10,
    title: "Pushes you to act quickly",
    nextStep: "Take your time. A real opening can wait while you check it.",
  },
  // About the sender's own firm. Agencies normally keep the client's name
  // private at first, so an unnamed client is never a signal. Only counted for
  // free and disposable addresses (see buildRecruiterResult), where it means
  // nothing identifies the sender; with a free address it reaches moderate.
  no_affiliation_given: {
    setBy: "claude",
    points: 20,
    title: "Doesn't say who they work for",
    nextStep:
      "Ask which recruiting firm they work for, then look it up yourself.",
  },
  ai_template_artifacts: {
    setBy: "claude",
    points: 5,
    title: "Looks like an unfinished template",
    nextStep:
      "Ask a specific question about the role and see whether the answer fits.",
  },
} as const satisfies Record<string, FlagMeta>;

export type RecruiterFlagId = keyof typeof RECRUITER_FLAGS;

export interface RecruiterFinding {
  id: RecruiterFlagId;
  /** One sentence on what was found. */
  reason: string;
  /** Exact words from the message. */
  quote?: string;
}

export interface RecruiterFlag extends RecruiterFinding {
  title: string;
}

export type CautionLevel = "low" | "moderate" | "high";

/** Lookups that gave no answer. Shown to the user, never scored. */
export type UncheckedLookup = "domain_age" | "mail_server";

export interface RecruiterCheckResult {
  /** 0 = no signals found, 100 = many strong signals. */
  riskScore: number;
  cautionLevel: CautionLevel;
  summary: string;
  /** Strongest first. */
  flags: RecruiterFlag[];
  nextSteps: string[];
  unchecked: UncheckedLookup[];
  source: "claude";
  modelLabel?: string;
}

// ── Sender ─────────────────────────────────────────────────────────────────

const FREE_EMAIL_PROVIDERS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.uk",
  "yahoo.ca",
  "yahoo.co.in",
  "ymail.com",
  "rocketmail.com",
  "outlook.com",
  "hotmail.com",
  "hotmail.co.uk",
  "live.com",
  "live.co.uk",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "aim.com",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "tutanota.com",
  "tuta.com",
  "gmx.com",
  "gmx.net",
  "gmx.de",
  "web.de",
  "mail.com",
  "zohomail.com",
  "fastmail.com",
  "hey.com",
  "yandex.com",
  "yandex.ru",
  "mail.ru",
  "qq.com",
  "163.com",
  "126.com",
  "comcast.net",
  "verizon.net",
  "att.net",
  "sbcglobal.net",
  "cox.net",
]);

/** Real careers domains that would otherwise look like imitations. */
const KNOWN_CAREER_DOMAINS = new Set(["amazon.jobs", "metacareers.com"]);

const HIRING_WORDS = [
  "careers",
  "career",
  "jobs",
  "job",
  "hr",
  "hiring",
  "hire",
  "recruiting",
  "recruitment",
  "recruiter",
  "recruit",
  "talent",
  "staffing",
  "employment",
  "onboarding",
  "offers",
  "apply",
  "team",
];
const ONLY_HIRING_WORDS_RE = new RegExp(`^(?:${HIRING_WORDS.join("|")})+$`);

const LEGAL_SUFFIX_RE =
  /\b(?:inc|incorporated|llc|ltd|limited|corp|corporation|co|company|plc|gmbh)\b\.?/g;

/** Accepts "Name <name@example.com>", the way mail apps copy an address. */
export function parseSenderEmail(raw: string): string {
  const bracketed = /<([^<>]+)>\s*$/.exec(raw);
  return (bracketed ? bracketed[1] : raw).trim().toLowerCase();
}

export function isFreeEmailProvider(domain: string): boolean {
  return FREE_EMAIL_PROVIDERS.has(domain);
}

/**
 * True for a domain made of the company's name plus only hiring words, such as
 * "pfizer-careers.com" for Pfizer. Some real employers do this too, so it is a
 * reason to check, not proof.
 */
export function isCompanyLookalike(domain: string, company: string): boolean {
  const registered = getRegisteredDomain(domain);
  if (KNOWN_CAREER_DOMAINS.has(registered)) return false;

  const name = company
    .toLowerCase()
    .normalize("NFKD")
    .replace(LEGAL_SUFFIX_RE, "")
    .replace(/[^a-z0-9]/g, "");
  if (name.length < 3) return false;

  const label = registered.split(".")[0].replace(/-/g, "");
  if (label === name) return false;

  const rest = label.startsWith(name)
    ? label.slice(name.length)
    : label.endsWith(name)
      ? label.slice(0, -name.length)
      : "";
  return ONLY_HIRING_WORDS_RE.test(rest);
}

export interface SenderFacts {
  /** Result of validateEmailLocal() on the sender's address. */
  email: EmailValidationResult;
  company: string;
  /** null = unknown, or not looked up (free provider). */
  hasMx: boolean | null;
  /** True when registered at least 30 days ago. null as above. */
  isOldDomain: boolean | null;
}

export function getSenderFindings(facts: SenderFacts): {
  findings: RecruiterFinding[];
  unchecked: UncheckedLookup[];
} {
  const { email, company, hasMx, isOldDomain } = facts;
  const domain = email.email.split("@")[1];

  if (isFreeEmailProvider(domain)) {
    return {
      findings: [
        {
          id: "free_email_provider",
          reason: `Anyone can open a ${domain} address. Some independent recruiters use one, but most write from a company domain.`,
        },
      ],
      unchecked: [],
    };
  }

  const findings: RecruiterFinding[] = [];
  const isKnownCareerDomain = KNOWN_CAREER_DOMAINS.has(
    getRegisteredDomain(domain),
  );

  if (email.suggestion) {
    // Checked before the disposable list, which also holds typo domains such
    // as gmial.com.
    findings.push({
      id: "lookalike_domain",
      reason: `${domain} looks like a misspelling of ${email.suggestion.split("@")[1]}. Check that you copied the address correctly.`,
    });
  } else if (!email.checks.notDisposable) {
    findings.push({
      id: "disposable_sender",
      reason: `${domain} is on our list of disposable email services.`,
    });
  } else if (
    !isKnownCareerDomain &&
    (!checkBrandSquat(domain) || !checkTyposquat(domain))
  ) {
    findings.push({
      id: "lookalike_domain",
      reason: `${domain} resembles a well-known company's domain but isn't its main one.`,
    });
  } else if (isCompanyLookalike(domain, company)) {
    findings.push({
      id: "lookalike_domain",
      reason: `${domain} adds hiring words to the company's name. Some employers do this, but so do people imitating them.`,
    });
  }

  if (isOldDomain === false) {
    findings.push({
      id: "new_domain",
      reason: `${domain} was registered in the last 30 days.`,
    });
  }
  if (hasMx === false) {
    findings.push({
      id: "no_mail_server",
      reason: `We found no mail server for ${domain}, so replies may not arrive.`,
    });
  }

  const unchecked: UncheckedLookup[] = [];
  if (isOldDomain === null) unchecked.push("domain_age");
  if (hasMx === null) unchecked.push("mail_server");
  return { findings, unchecked };
}

// ── Message ────────────────────────────────────────────────────────────────

/**
 * Local link checks only: links are never fetched. Uses `safe` rather than the
 * score, because before any network check a clearly bad link can still score 80.
 */
export function getLinkFindings(message: string): RecruiterFinding[] {
  const hosts = extractUrls(message)
    .map((url) => validateUrlLocal(url))
    .filter((result) => !result.safe)
    .map((result) => new URL(result.url).hostname);
  if (hosts.length === 0) return [];

  const others = new Set(hosts).size - 1;
  return [
    {
      id: "suspicious_link",
      reason: `The link to ${hosts[0]}${others > 0 ? ` and ${others} more` : ""} shows patterns often seen in unsafe links.`,
    },
  ];
}

export interface RawClaudeFlag {
  id: string;
  reason: string;
  quote?: string | null;
}

const MAX_REASON_LENGTH = 300;
const MAX_QUOTE_LENGTH = 300;

function normaliseForQuoteMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Keeps only flags Claude is allowed to raise, once each, and drops any quote
 * that isn't really in the message.
 */
export function cleanClaudeFlags(
  raw: RawClaudeFlag[],
  message: string,
): RecruiterFinding[] {
  const haystack = normaliseForQuoteMatch(message);
  const seen = new Set<string>();
  const findings: RecruiterFinding[] = [];

  for (const { id, reason, quote } of raw) {
    if (!Object.hasOwn(RECRUITER_FLAGS, id) || seen.has(id)) continue;
    const flagId = id as RecruiterFlagId;
    if (RECRUITER_FLAGS[flagId].setBy !== "claude") continue;
    seen.add(id);

    const needle = quote ? normaliseForQuoteMatch(quote) : "";
    const isRealQuote =
      needle !== "" &&
      needle.length <= MAX_QUOTE_LENGTH &&
      haystack.includes(needle);

    findings.push({
      id: flagId,
      reason: reason.trim().slice(0, MAX_REASON_LENGTH),
      ...(isRealQuote && { quote: quote!.trim() }),
    });
  }
  return findings;
}

// ── Result ─────────────────────────────────────────────────────────────────

export const MODERATE_CAUTION_THRESHOLD = 30;
export const HIGH_CAUTION_THRESHOLD = 60;

function getCautionLevel(riskScore: number): CautionLevel {
  if (riskScore >= HIGH_CAUTION_THRESHOLD) return "high";
  if (riskScore >= MODERATE_CAUTION_THRESHOLD) return "moderate";
  return "low";
}

function buildSummary(level: CautionLevel, count: number): string {
  if (count === 0) {
    return "We found none of the risk signals we look for. That doesn't prove the message is genuine.";
  }
  const plural = count === 1 ? "" : "s";
  const signals = `${count} risk signal${plural}`;
  switch (level) {
    case "low":
      return `We found ${count} minor risk signal${plural}. That doesn't prove the message is genuine.`;
    case "moderate":
      return `We found ${signals} worth checking before you reply.`;
    case "high":
      return `We found ${signals}. Verify this recruiter before you reply or share anything.`;
  }
}

const MAX_FLAG_NEXT_STEPS = 3;
const VERIFY_STEP =
  "Before you share personal details, confirm the role with the employer or the recruiter's agency, using contact details from its own website.";

export function buildRecruiterResult(input: {
  findings: RecruiterFinding[];
  unchecked?: UncheckedLookup[];
  modelLabel?: string;
}): RecruiterCheckResult {
  const ids = new Set(input.findings.map((f) => f.id));
  const findings = input.findings.filter((f) => {
    switch (f.id) {
      case "company_domain_mismatch":
        // The sender's domain is already covered by these two, so a mismatch
        // on top would count the same fact twice.
        return !(ids.has("free_email_provider") || ids.has("lookalike_domain"));
      case "no_affiliation_given":
        // Any other domain names an organisation the user can look up, and
        // short notes from a work address often don't repeat it.
        return ids.has("free_email_provider") || ids.has("disposable_sender");
      default:
        return true;
    }
  });

  const flags = findings
    .map((f) => ({ ...f, title: RECRUITER_FLAGS[f.id].title }))
    .sort(
      (a, b) => RECRUITER_FLAGS[b.id].points - RECRUITER_FLAGS[a.id].points,
    );
  const riskScore = Math.min(
    100,
    flags.reduce((sum, f) => sum + RECRUITER_FLAGS[f.id].points, 0),
  );
  const cautionLevel = getCautionLevel(riskScore);
  const flagSteps = [
    ...new Set(flags.map((f) => RECRUITER_FLAGS[f.id].nextStep as string)),
  ].slice(0, MAX_FLAG_NEXT_STEPS);

  return {
    riskScore,
    cautionLevel,
    summary: buildSummary(cautionLevel, flags.length),
    flags,
    nextSteps: [...flagSteps, VERIFY_STEP],
    unchecked: input.unchecked ?? [],
    source: "claude",
    modelLabel: input.modelLabel,
  };
}
