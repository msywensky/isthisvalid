"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import AdSenseBanner from "@/components/AdSenseBanner";
import CheckShell from "@/components/CheckShell";
import RecruiterFAQ from "@/components/RecruiterFAQ";
import RecruiterResultCard from "@/components/RecruiterResultCard";
import ShareButton from "@/components/ShareButton";
import {
  buildRecruiterResult,
  type RecruiterCheckResult,
} from "@/lib/recruiter-check";

type Phase = "idle" | "loading" | "result" | "error";

const MAX_MESSAGE_LENGTH = 8000;

const EXAMPLE = {
  senderEmail: "talent@example.com",
  company: "",
  message:
    "I'm recruiting for a confidential VP role at a leading pharma company. Before we can schedule a call, please send your resume and a two-page Statement of Purpose. If you don't have one, I can refer you to a specialist who will prepare it for a small fee. The team is deciding today, so please reply within 24 hours.",
};

/** Pre-baked findings for the example, so it never calls the API. */
const EXAMPLE_RESULT = buildRecruiterResult({
  findings: [
    {
      id: "upsell_funnel",
      reason: "The message refers you to someone who charges to write it.",
      quote: "a specialist who will prepare it for a small fee",
    },
    {
      id: "doc_gatekeeping",
      reason: "It asks for an essay before any conversation.",
      quote: "Before we can schedule a call",
    },
    {
      id: "urgency_or_pressure",
      reason: "It gives you one day to respond.",
      quote: "please reply within 24 hours",
    },
    {
      id: "no_company_details",
      reason: "It names neither the employer nor a recruiting agency.",
      quote: "a leading pharma company",
    },
  ],
});

const CHECKS = [
  ["📧", "The sender", "Free, disposable, lookalike or brand-new domains"],
  ["💸", "Money", "Fees, equipment purchases, or checks to deposit"],
  ["🪪", "Personal details", "ID or bank requests before a real offer"],
  ["📝", "Unpaid work", "Essays or a Statement of Purpose before a call"],
  ["💬", "Odd interviews", "Chat apps, or no live conversation at all"],
] as const;

const INPUT_CLASSES =
  "w-full rounded-xl border-2 border-zinc-700 bg-zinc-900 px-4 py-3 text-white placeholder-zinc-500 text-base focus:outline-none focus:border-fuchsia-500 focus:ring-2 focus:ring-fuchsia-500/30 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-150";
const LABEL_CLASSES = "block text-sm font-medium text-zinc-200 mb-1.5";
const LINK_CLASSES =
  "cursor-pointer text-sm text-fuchsia-400 hover:text-fuchsia-300 underline underline-offset-2 transition-colors";

export default function RecruiterCheckPage() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [senderEmail, setSenderEmail] = useState("");
  const [company, setCompany] = useState("");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<RecruiterCheckResult | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const loading = phase === "loading";
  const tooLong = message.trim().length > MAX_MESSAGE_LENGTH;
  const canSubmit =
    !loading && !tooLong && senderEmail.trim() !== "" && message.trim() !== "";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    setPhase("loading");
    setErrorMsg("");
    try {
      const res = await fetch("/api/debunk/recruiter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senderEmail, company, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Something went wrong. Please try again.");
        setPhase("error");
        return;
      }
      setResult(data as RecruiterCheckResult);
      setPhase("result");
    } catch {
      setErrorMsg("Network error. Please check your connection and try again.");
      setPhase("error");
    }
  }

  function handleReset() {
    setPhase("idle");
    setResult(null);
    setErrorMsg("");
    setSenderEmail("");
    setCompany("");
    setMessage("");
  }

  return (
    <CheckShell
      icon="💼"
      label="Recruiter Checker"
      headline={
        <>
          Real <span className="text-fuchsia-400">recruiter</span>?
        </>
      }
      sub="Check a recruiter's email or job offer before you reply. We look at who sent it and what they're asking for."
    >
      <AdSenseBanner slot="top" className="w-full max-w-xl" />

      <section
        className="w-full max-w-xl space-y-6"
        aria-label="Recruiter check"
      >
        {/* The form stays up on an error, so nothing has to be pasted again. */}
        {phase !== "result" && (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="sender-email" className={LABEL_CLASSES}>
                Sender&apos;s email address
              </label>
              <input
                id="sender-email"
                type="text"
                inputMode="email"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={254}
                placeholder="name@company.com"
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                disabled={loading}
                aria-describedby="sender-help"
                className={INPUT_CLASSES}
              />
              <p id="sender-help" className="mt-1.5 text-sm text-zinc-400">
                No email address? Use the{" "}
                <Link
                  href="/check/text"
                  className="text-fuchsia-400 hover:underline"
                >
                  Text / SMS checker
                </Link>{" "}
                instead.
              </p>
            </div>

            <div>
              <label htmlFor="company" className={LABEL_CLASSES}>
                Company they say is hiring{" "}
                <span className="font-normal text-zinc-400">(optional)</span>
              </label>
              <input
                id="company"
                type="text"
                autoComplete="off"
                maxLength={100}
                placeholder="Helps us spot lookalike domains"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                disabled={loading}
                className={INPUT_CLASSES}
              />
            </div>

            <div>
              <label htmlFor="message" className={LABEL_CLASSES}>
                Their message
              </label>
              <textarea
                id="message"
                rows={8}
                placeholder="Paste the recruiter's message here…"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                disabled={loading}
                aria-describedby="message-count"
                aria-invalid={tooLong}
                className={`${INPUT_CLASSES} leading-relaxed resize-y`}
              />
              <p
                id="message-count"
                className={`mt-1 text-xs text-right ${tooLong ? "text-red-400" : "text-zinc-400"}`}
              >
                {message.trim().length.toLocaleString("en-US")} / 8,000
              </p>
            </div>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setSenderEmail(EXAMPLE.senderEmail);
                  setCompany(EXAMPLE.company);
                  setMessage(EXAMPLE.message);
                  setResult(EXAMPLE_RESULT);
                  setPhase("result");
                }}
                className="cursor-pointer text-xs text-zinc-400 hover:text-zinc-200 underline underline-offset-2 transition-colors disabled:opacity-50"
              >
                Try an example
              </button>
              <button
                type="submit"
                disabled={!canSubmit}
                className="rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 active:bg-fuchsia-700 disabled:opacity-50 disabled:cursor-not-allowed px-6 py-3 font-semibold text-white text-sm transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-fuchsia-400/60"
              >
                {loading ? "Checking…" : "Check message →"}
              </button>
            </div>
          </form>
        )}

        <div aria-live="polite" aria-atomic="true" className="contents">
          {phase === "result" && result && (
            <div className="space-y-4">
              {result === EXAMPLE_RESULT && (
                <blockquote className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-sm text-zinc-400 leading-relaxed">
                  <span className="font-medium text-zinc-200">
                    Example message:
                  </span>{" "}
                  {EXAMPLE.message}
                </blockquote>
              )}
              <RecruiterResultCard result={result} />
              <ShareButton input={{ kind: "recruiter", result }} />
              <button
                type="button"
                onClick={handleReset}
                className={LINK_CLASSES}
              >
                ← Check another message
              </button>
            </div>
          )}

          {phase === "error" && (
            <div className="rounded-2xl border border-red-800/50 bg-red-950/20 px-6 py-4">
              <p className="text-red-400 font-semibold text-sm">
                ⚠️ {errorMsg}
              </p>
            </div>
          )}
        </div>
      </section>

      {phase !== "result" && (
        <section className="w-full max-w-xl space-y-4 text-sm text-zinc-400">
          <h2 className="text-zinc-300 font-semibold text-base">
            What we look for
          </h2>
          <ul className="space-y-2">
            {CHECKS.map(([icon, name, detail]) => (
              <li key={name} className="flex items-start gap-3">
                <span aria-hidden="true">{icon}</span>
                <span>
                  <strong className="text-zinc-200">{name}</strong> — {detail}
                </span>
              </li>
            ))}
          </ul>
          <p>
            We don&apos;t store the message, the company or the sender&apos;s
            address.
          </p>
        </section>
      )}

      <RecruiterFAQ />
    </CheckShell>
  );
}
