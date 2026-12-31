import KofiDonation from "@/components/KofiDonation";
import type {
  CautionLevel,
  RecruiterCheckResult,
  UncheckedLookup,
} from "@/lib/recruiter-check";
import { RECRUITER_CAUTION_LABELS } from "@/lib/result-verdict";

// "low" is neutral on purpose, not green: finding no signals isn't proof.
const LEVEL_CONFIG: Record<
  CautionLevel,
  { emoji: string; text: string; badge: string; card: string }
> = {
  low: {
    emoji: "🔎",
    text: "text-zinc-100",
    badge: "border-zinc-700 bg-zinc-800/60",
    card: "border-zinc-700 bg-zinc-900/60",
  },
  moderate: {
    emoji: "⚠️",
    text: "text-yellow-400",
    badge: "border-yellow-800/50 bg-yellow-950/40",
    card: "border-yellow-500/50 bg-yellow-950/40",
  },
  high: {
    emoji: "🛑",
    text: "text-red-400",
    badge: "border-red-800/50 bg-red-950/40",
    card: "border-rose-500/50 bg-rose-950/40",
  },
};

const UNCHECKED_LABELS: Record<UncheckedLookup, string> = {
  domain_age: "how old the sender's domain is",
  mail_server: "whether the sender's domain can receive mail",
};

export default function RecruiterResultCard({
  result,
}: {
  result: RecruiterCheckResult;
}) {
  const cfg = LEVEL_CONFIG[result.cautionLevel];

  return (
    <div
      className={`w-full max-w-xl rounded-2xl border-2 p-6 space-y-5 ${cfg.card}`}
    >
      <div
        className={`flex items-start justify-between gap-4 rounded-xl border px-4 py-3 ${cfg.badge}`}
      >
        <div className="flex items-start gap-3 min-w-0">
          <span className="text-2xl mt-0.5 shrink-0" aria-hidden="true">
            {cfg.emoji}
          </span>
          <div className="min-w-0">
            <p className={`font-bold text-lg leading-tight ${cfg.text}`}>
              {RECRUITER_CAUTION_LABELS[result.cautionLevel]}
            </p>
            <p className="text-zinc-300 text-sm mt-0.5 leading-snug">
              {result.summary}
            </p>
          </div>
        </div>
        <p className="shrink-0 text-right">
          <span className="block text-xs text-zinc-400">Risk</span>
          <span className={`text-lg font-bold ${cfg.text}`}>
            {result.riskScore}
          </span>
          <span className="text-xs text-zinc-400">/100</span>
        </p>
      </div>

      {result.flags.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-zinc-200">
            Risk signals found
          </h2>
          <ul className="space-y-3">
            {result.flags.map((flag) => (
              <li key={flag.id} className="text-sm">
                <p className="font-medium text-zinc-100">{flag.title}</p>
                <p className="text-zinc-300 leading-relaxed">{flag.reason}</p>
                {flag.quote && (
                  <p className="mt-1 border-l-2 border-zinc-600 pl-3 text-zinc-400 break-words">
                    &ldquo;{flag.quote}&rdquo;
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-zinc-200">What to do next</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-zinc-300 leading-relaxed">
          {result.nextSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ul>
      </section>

      {result.unchecked.length > 0 && (
        <p className="text-sm text-zinc-400">
          We couldn&apos;t check{" "}
          {result.unchecked.map((u) => UNCHECKED_LABELS[u]).join(" or ")}. This
          didn&apos;t affect the result.
        </p>
      )}

      <p className="pt-3 border-t border-zinc-800 text-xs text-zinc-400">
        Automated check by {result.modelLabel ?? "Claude"} and our own sender
        checks. It can be wrong, and it isn&apos;t a judgement about any person
        or company.
      </p>

      <KofiDonation />
    </div>
  );
}
