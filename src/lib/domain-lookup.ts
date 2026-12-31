/**
 * Free network lookups on a domain, shared by the email, URL and recruiter
 * routes. Server-only (Node DNS). Both return null when the answer is unknown,
 * which callers must never treat as a bad sign.
 */
import { promises as dns } from "dns";

/**
 * DNS MX record lookup with a 3 s timeout.
 * Returns:
 *   true  — at least one MX record found (domain can receive email)
 *   false — domain exists but has no MX records (ENODATA / ENOTFOUND)
 *   null  — DNS timeout or transient error (don’t penalise the user)
 */
export async function resolveMx(domain: string): Promise<boolean | null> {
  const timeout = new Promise<null>((resolve) =>
    setTimeout(() => resolve(null), 3_000),
  );
  const lookup = dns
    .resolveMx(domain)
    .then((records) => records.length > 0)
    .catch((err: NodeJS.ErrnoException) => {
      const noMx = ["ENODATA", "ENOTFOUND", "ESERVFAIL", "EREFUSED"];
      return noMx.includes(err.code ?? "") ? false : null;
    });
  return Promise.race([lookup, timeout]);
}

/**
 * Queries rdap.org (a unified RDAP aggregator) to determine when a domain
 * was first registered.
 *
 * Returns:
 *   true  — domain was registered ≥ 30 days ago (not newly registered)
 *   false — domain was registered < 30 days ago (high phishing risk)
 *   null  — RDAP unavailable, no registration event, or timeout
 */
export async function checkDomainAge(domain: string): Promise<boolean | null> {
  try {
    const res = await fetch(
      `https://rdap.org/domain/${encodeURIComponent(domain)}`,
      {
        headers: {
          Accept: "application/rdap+json",
          // rdap.org answers 403 to Node's default user agent.
          "User-Agent": "domain-age-check/1.0",
        },
        signal: AbortSignal.timeout(4_000),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      events?: Array<{ eventAction: string; eventDate: string }>;
    };
    const registration = (data.events ?? []).find(
      (e) => e.eventAction === "registration",
    );
    if (!registration) return null;
    const regDate = new Date(registration.eventDate);
    if (isNaN(regDate.getTime())) return null;
    const ageDays = (Date.now() - regDate.getTime()) / (1000 * 60 * 60 * 24);
    return ageDays >= 30;
  } catch {
    return null;
  }
}
