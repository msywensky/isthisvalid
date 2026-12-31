# isthisvalid.com — Maintenance-Grade Technical Documentation

**Generated:** March 3, 2026 | **Build:** ✅ clean (18 routes) | **Tests:** ✅ 403/403 | **Branch:** `main`

---

## 1. Project Overview

### Purpose & Business Value

isthisvalid.com is a free, no-signup, multi-tool verification hub that lets any member of the public instantly check whether an email address is real, a URL is safe, a text message is a scam, or a phone number is suspicious. The funding model is Ko-fi voluntary donations plus contextual affiliate links (ZeroBounce for email verification, NordVPN for URL safety); Google AdSense advertising is pending approval and not yet active. Hosted on Vercel; all computation happens in serverless API routes. Zero user accounts, zero persistent PII.

### High-Level Architecture

```mermaid
C4Context
    title isthisvalid.com — System Context

    Person(user, "User", "Browser — no account required")

    System_Boundary(vercel, "Vercel Edge / Serverless") {
        System(nextjs, "Next.js 16 App", "React RSC + API Routes")
    }

    System_Ext(zerobounce, "ZeroBounce API", "SMTP mailbox verification")
    System_Ext(emailable, "Emailable API", "SMTP fallback")
    System_Ext(safebrowsing, "Google Safe Browsing v4", "Malware/phishing lists")
    System_Ext(claude, "Anthropic Claude", "LLM scam detection")
    System_Ext(abstractapi, "AbstractAPI Phone", "Carrier lookup (preferred)")
    System_Ext(numverify, "NumVerify", "Carrier lookup (fallback)")
    System_Ext(upstash, "Upstash Redis", "Rate limiting + caching")
    System_Ext(adsense, "Google AdSense", "Ad revenue")
    System_Ext(analytics, "Vercel Analytics", "Page-view telemetry")

    Rel(user, nextjs, "HTTPS")
    Rel(nextjs, zerobounce, "REST — email verify")
    Rel(nextjs, emailable, "REST — fallback")
    Rel(nextjs, safebrowsing, "REST — URL threat lookup")
    Rel(nextjs, claude, "REST — text analysis")
    Rel(nextjs, abstractapi, "REST — phone carrier lookup")
    Rel(nextjs, numverify, "REST — carrier fallback")
    Rel(nextjs, upstash, "Redis — rate limits + caches")
    Rel(nextjs, adsense, "Script tag — display ads")
    Rel(nextjs, analytics, "Client beacon — page views")
```

### Core Design Patterns & Rationale

| Pattern                             | Where                                                                                                  | Why                                                                                                                             |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| **Pipeline / merge pattern**        | email-validator, url-validator, phone-validator                                                        | Cheap local checks first, progressive enrichment with paid APIs. Early exits avoid burning paid credits.                        |
| **Pluggable provider abstraction**  | smtp-provider.ts, carrier-provider.ts                                                                  | Swap ZeroBounce ↔ Emailable or AbstractAPI ↔ NumVerify by setting/unsetting env vars — no code changes.                         |
| **Progressive scoring (0–100)**     | All three validators                                                                                   | Single number powers UI ring + `safe`/`valid` verdict. Caps and floors encode business rules.                                   |
| **Graceful no-op when keys absent** | rate-limit, llm-client, smtp-cache, smtp-provider, phone-cache, carrier-provider                       | Entire tool still works in local dev with zero env vars.                                                                        |
| **Result-merge functions**          | `applyMxResult`, `mergeSmtpResult`, `applyHeadResult`, `applySafeBrowsingResult`, `applyCarrierResult` | Each async check returns an enriched copy — no mutation, easy to test in isolation.                                             |
| **SHA-256 cache keying**            | smtp-cache, phone-cache, text route                                                                    | PII-safe: the raw email/phone/text is never stored in Redis.                                                                    |
| **Layout-scoped JSON-LD**           | Each tool's `layout.tsx`                                                                               | FAQPage structured data must appear only on the relevant page. Root layout carries only the site-level `WebApplication` schema. |
| **Server Components by default**    | All UI except forms                                                                                    | Reduces JS bundle; forms that need `useState` are narrow Client Components.                                                     |

### Tech Stack

| Technology               | Version | Role                                                                      |
| ------------------------ | ------- | ------------------------------------------------------------------------- |
| Next.js                  | 16.1.6  | Framework — App Router, RSC, API routes, static generation                |
| React                    | 19.2.3  | UI                                                                        |
| TypeScript               | ^5      | Language — strict mode throughout                                         |
| Tailwind CSS             | v4      | Styling — always-dark, utility-first                                      |
| Zod                      | v4.3.6  | Runtime request validation (`z.object`, `safeParse`)                      |
| @upstash/ratelimit       | 2.0.8   | Serverless rate limiting                                                  |
| @upstash/redis           | 1.36.2  | Redis client (REST-based, works in Edge/serverless)                       |
| @anthropic-ai/sdk        | 0.78.0  | Claude API wrapper                                                        |
| libphonenumber-js        | latest  | Google's libphonenumber compiled to JS — phone parsing + ITU-T validation |
| disposable-email-domains | 1.0.62  | 57,000+ disposable domain list                                            |
| mailchecker              | 6.0.19  | Additional disposable domain coverage (merged at build time)              |
| Jest + ts-jest           | 30.x    | Unit testing                                                              |

---

## 2. Local Development Setup

### Prerequisites

- Node.js ≥ 20 (LTS recommended)
- npm ≥ 10

### Step-by-Step

```bash
# 1. Clone
git clone https://github.com/msywensky/isthisvalid.git
cd isthisvalid

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env.local
# Fill in at minimum ANTHROPIC_API_KEY if you want the text tool to work.
# Leave all other keys blank to use local-only checks (still fully functional).

# 4. Run development server
npm run dev
# → http://localhost:3000

# 5. Run tests
npm test

# 6. Production build (TypeScript type-check + static generation)
npm run build
```

### Environment Variables

| Variable                               | Required?                   | Default / Fallback                | Notes                                                          |
| -------------------------------------- | --------------------------- | --------------------------------- | -------------------------------------------------------------- |
| `ANTHROPIC_API_KEY`                    | For text tool               | Tool returns error if absent      | Set spend cap in Anthropic console first                       |
| `ANTHROPIC_MODEL`                      | No                          | `claude-haiku-5-5`                | e.g. `claude-sonnet-5-6` for a larger model                    |
| `ANTHROPIC_MAX_TOKENS`                 | No                          | `2048`                            | Includes thinking; low values cut answers off                  |
| `ANTHROPIC_EFFORT`                     | No                          | Not sent when unset               | `low`, `medium`, `high` or `max`; unsupported on Haiku 4.5     |
| `ZEROBOUNCE_API_KEY`                   | Preferred SMTP              | Local+MX only if absent           | 100 free verifications/month                                   |
| `EMAILABLE_API_KEY`                    | SMTP fallback               | Ignored if ZeroBounce present     | 250 one-time free                                              |
| `ABSTRACT_API_PHONE_KEY`               | Preferred carrier API       | Local-only phone result if absent | 250 free lookups/month (AbstractAPI Phone Intelligence)        |
| `NUMVERIFY_API_KEY`                    | Carrier API fallback        | Ignored if Abstract key present   | 100 free lookups/month; requires HTTP (not HTTPS) on free tier |
| `UPSTASH_REDIS_REST_URL`               | For rate limiting + caching | No-op if absent                   | Create at [upstash.com](https://upstash.com)                   |
| `UPSTASH_REDIS_REST_TOKEN`             | For rate limiting + caching | No-op if absent                   | Paired with URL above                                          |
| `GOOGLE_SAFE_BROWSING_API_KEY`         | For URL threat check        | Skipped if absent                 | 10,000 req/day free                                            |
| `NEXT_PUBLIC_ADSENSE_ID`               | For ad revenue              | Ads hidden if blank               | Leave blank until AdSense approved                             |
| `NEXT_PUBLIC_ZEROBOUNCE_AFFILIATE_URL` | For affiliate nudge         | Placeholder shown                 | Set when affiliate link obtained                               |
| `NEXT_PUBLIC_NORDVPN_AFFILIATE_URL`    | For affiliate nudge         | Placeholder shown                 | Set when affiliate link obtained                               |
| `NEXT_PUBLIC_KOFI_USERNAME`            | For Ko-fi donations         | Link hidden if blank              | Set to your Ko-fi username (no `https://` prefix)              |

### Commands

```bash
npm run dev            # Dev server with hot reload
npm run build          # Production build (also type-checks)
npm run start          # Serve the production build locally
npm run lint           # ESLint
npm test               # Jest — all suites
npm run test:watch     # Jest in watch mode
npm run test:coverage  # Jest with lcov coverage report (→ coverage/)
npm run generate-og    # Regenerate OG image (scripts/generate-og.mjs)
```

### Common Gotchas

1. **Zod v4 breaking change**: Use `.issues` not `.errors` on `ZodError`. `.errors` is silently `undefined` at runtime.
2. **`disposable-email-domains` is a CommonJS ESM hybrid** — it exports an array, not a Set. `disposable-domains.ts` wraps it into a `Set` at module load time. Don't import it directly from API routes.
3. **`npm run build` is the source of truth for TypeScript errors.** The dev server may not surface all type errors. Always run before declaring production-ready.
4. **CRLF on Windows** — Git normalises line endings. The `privacy/page.tsx` CRLF warning on `git status` after editing is cosmetic; it resolves on the next Git touch.
5. **Redis is optional globally** — any code path that calls `getRedis()` must handle `null`. Every consumer (`smtp-cache`, `rate-limit`, text cache) already does this.

---

## 3. Architecture & Data Flow

### Route Map

```
/                      → app/page.tsx             Hub — tool cards (SSG)
/check/email           → check/email/page.tsx     Email tool (SSG shell, CSR form)
/check/url             → check/url/page.tsx       URL tool (SSG shell, CSR form)
/check/text            → check/text/page.tsx      Text tool (SSG shell, CSR form)
/check/phone           → check/phone/page.tsx     Phone tool (SSG shell, CSR form)
/check/image           → check/image/page.tsx     Image tool (SSG shell, CSR form → /api/debunk/image)
/check/recruiter       → check/recruiter/page.tsx Recruiter tool (SSG shell, CSR form)
/about                 → about/page.tsx           (SSG)
/privacy               → privacy/page.tsx         (SSG)
/terms                 → terms/page.tsx           (SSG)
/api/validate          → POST — email validation pipeline
/api/validate-url      → POST — URL validation pipeline
/api/validate-phone    → POST — phone validation pipeline (Node.js runtime)
/api/debunk/text       → POST — text/SMS scam analysis
/api/debunk/recruiter  → POST — recruiter message check (Claude, never cached or logged)
/api/debunk/image      → POST — image authenticity check (SightEngine, cached)
/sitemap.xml           → sitemap.ts               (SSG)
/robots.txt            → robots.ts                (SSG)
```

### Email Validation Data Flow

```mermaid
sequenceDiagram
    participant Browser
    participant Route as POST /api/validate
    participant Local as email-validator.ts
    participant DNS
    participant Cache as smtp-cache (Redis)
    participant SMTP as ZeroBounce / Emailable

    Browser->>Route: { email }
    Route->>Route: Rate limit check (20/min/IP)
    Route->>Local: validateEmailLocal(email)
    Note over Local: regex + RFC5321 dots + TLD + disposable + role + typo
    Local-->>Route: EmailValidationResult (source:"local")
    alt syntax invalid
        Route-->>Browser: local result (early exit)
    end
    Route->>DNS: resolveMx(domain) — 3s timeout
    DNS-->>Route: true | false | null
    Route->>Local: applyMxResult(local, hasMx)
    alt hasMx === false
        Route-->>Browser: MX result (early exit)
    end
    Route->>Route: getSmtpProvider() — ZeroBounce preferred
    alt no API key
        Route-->>Browser: MX result (no provider)
    end
    Route->>Cache: getCachedSmtpResult(email)
    alt cache hit
        Cache-->>Route: cached result
        Route-->>Browser: cached result
    end
    Route->>SMTP: provider.verify(email)
    SMTP-->>Route: SmtpVerifyResult
    Route->>Local: mergeSmtpResult(mxResult, smtpResult)
    Route->>Cache: setCachedSmtpResult(email, merged) [fire-and-forget]
    Route-->>Browser: EmailValidationResult (source:"zerobounce")
```

### URL Validation Data Flow

```mermaid
sequenceDiagram
    participant Browser
    participant Route as POST /api/validate-url
    participant Local as url-validator.ts
    participant Head as checkResolves (HEAD request)
    participant SB as Google Safe Browsing v4

    Browser->>Route: { url }
    Route->>Route: Rate limit check (20/min/IP)
    Route->>Local: validateUrlLocal(url)
    Note over Local: parse + scheme + IP + userinfo + shortener +<br/>keywords + punycode + TLD + brand squat +<br/>subdomain depth + suspicious TLD
    Local-->>Route: UrlValidationResult (source:"local")
    alt unparseable
        Route-->>Browser: local result (early exit)
    end
    Route->>Route: isPrivateHost(host) — SSRF guard
    alt private/loopback/reserved host
        Route-->>Browser: 400 Bad Request
    end
    Route->>Head: fetch(url, {method:"HEAD", redirect:"manual"})
    Head-->>Route: true | false | null (5s timeout)
    Route->>Local: applyHeadResult(local, resolves)
    alt no Safe Browsing key
        Route-->>Browser: head result
    end
    Route->>SB: POST threatMatches:find
    SB-->>Route: { matches? }
    Route->>Local: applySafeBrowsingResult(headResult, isFlagged)
    Route-->>Browser: UrlValidationResult (source:"safe-browsing")
```

### Text/SMS Data Flow

```mermaid
sequenceDiagram
    participant Browser
    participant Route as POST /api/debunk/text
    participant Redis
    participant Claude as Anthropic Claude

    Browser->>Route: { message }
    Route->>Route: Rate limit — 20/min/IP (burst)
    Route->>Route: isLlmConfigured() check
    Route->>Route: Zod validation (10–5000 chars)
    Route->>Redis: GET cacheKey(sha256(normalised message))
    alt cache hit (24h TTL) — daily limit NOT consumed
        Redis-->>Route: TextDebunkResult
        Route-->>Browser: cached result (X-Cache: HIT)
    end
    Route->>Route: Rate limit — 20/day/IP (spend cap, only on cache miss)
    Route->>Route: Strip [MSG]/[/MSG] from user input (delimiter injection guard)
    Route->>Claude: callClaude(SYSTEM_PROMPT, [MSG]sanitised[/MSG], timeout=30s)
    Claude-->>Route: raw JSON string
    Route->>Route: JSON.parse + Zod validate (DebunkResponseSchema)
    Route->>Route: coerceRiskScore() — enforce classification/score consistency
    Route->>Redis: SET cacheKey → result (TTL 86400s) [fire-and-forget]
    Route-->>Browser: TextDebunkResult (includes modelLabel)
```

---

### Phone Validation Data Flow

```mermaid
sequenceDiagram
    participant Browser
    participant Route as POST /api/validate-phone
    participant Local as phone-validator.ts
    participant Redis
    participant Carrier as AbstractAPI / NumVerify

    Browser->>Route: { phone }
    Route->>Route: Rate limit — 20/min/IP (shared with email/URL)
    Route->>Route: Zod validation (5–25 chars)
    Route->>Local: validatePhoneLocal(phone)
    Local-->>Route: PhoneValidationResult (source: "local")
    alt not parseable
        Route-->>Browser: 200 local-only result (score ≤30)
    end
    Route->>Route: getCarrierProvider() — AbstractAPI preferred, NumVerify fallback
    alt no carrier key configured
        Route-->>Browser: 200 local-only result
    end
    Route->>Redis: GET itv:phone:{sha256(e164)} (30-day TTL)
    alt cache hit
        Redis-->>Route: PhoneValidationResult (cached)
        Route->>Route: re-stamp input from current request
        Route-->>Browser: cached result (X-Cache: HIT)
    end
    Route->>Carrier: carrier.lookup(e164) — 8s timeout
    Carrier-->>Route: CarrierData { carrier, lineType, active, location }
    Route->>Local: applyCarrierResult(local, carrierData)
    Local-->>Route: PhoneValidationResult (source: "abstract"|"numverify")
    Route->>Redis: SET itv:phone:{sha256(e164)} (TTL 2592000s) [fire-and-forget]
    Route-->>Browser: PhoneValidationResult
```

---

## 4. Key Modules & Critical Code Walkthrough

### `src/lib/email-validator.ts`

**Responsibility:** Pure, synchronous local email analysis. No network calls. The only exported functions used externally are `validateEmailLocal`, `applyMxResult`, `mergeSmtpResult`.

**Public API:**

```typescript
validateEmailLocal(rawEmail: string): EmailValidationResult
applyMxResult(local: EmailValidationResult, hasMx: boolean | null): EmailValidationResult
mergeSmtpResult(local: EmailValidationResult, smtp: SmtpVerifyResult): EmailValidationResult
mergeEmailableResult(...)   // @deprecated — thin shim over mergeSmtpResult; keep for test compat
```

**Scoring system** (`computeScore`):

```
syntax        +40   (mandatory for any meaningful score)
validTld      +15
notDisposable +25
notRole       +10
hasMx=true    → min(score+5, 100)    small bonus, not decisive
hasMx=false   → min(score, 15)       hard cap — domain can't receive mail
apiDeliverable=true  → min(score+10, 100)   lifts cap
apiDeliverable=false → min(score, 10)        below hasMx=false cap (stronger signal)
```

**Critical invariant — the typo cap:** When `suggestion` is set (domain is a known typo), the score is capped at ≤65 in `validateEmailLocal`, re-enforced in `applyMxResult`, and only lifted in `mergeSmtpResult` when `apiDeliverable === true`. `hasMx === true` alone is NOT sufficient to lift the cap — a typo domain could still own MX records. This was Bug 5 from the Feb 26 session.

**Critical invariant — `mergeSmtpResult` valid formula:**

```typescript
valid =
  local.checks.syntax &&
  local.checks.validTld && // ← Bug 3 fix: must check this too
  checks.notDisposable &&
  local.checks.hasMx !== false &&
  (smtp.deliverable === true || (!smtp.undeliverable && local.valid));
```

If `smtp.deliverable === true` short-circuits, `validTld` must still be checked independently — otherwise a malformed domain can emerge as `valid: true`.

**Non-obvious decisions:**

- `void email` in `buildMessage` — the parameter is unused by design (messages are generic, not personalised). Suppressed to keep TypeScript strict happy.
- `buildMessage`'s `validTld` branch is technically dead code — the regex already rejects bad TLDs. It exists as a safety net for future regex relaxation. Do not delete.
- Role addresses are `valid: true` — role inboxes _can_ receive mail; they're penalised via score (80/100) and a flagged message, not hard-rejected. This is intentional.

---

### `src/lib/url-validator.ts`

**Responsibility:** Local URL analysis + merge helpers for HEAD and Safe Browsing results.

**Public API:**

```typescript
validateUrlLocal(rawUrl: string): UrlValidationResult
applyHeadResult(result: UrlValidationResult, resolves: boolean | null): UrlValidationResult
applySafeBrowsingResult(result: UrlValidationResult, isFlagged: boolean): UrlValidationResult
applyRdapResult(result: UrlValidationResult, isOld: boolean | null): UrlValidationResult
applyRedirectResult(result: UrlValidationResult, destResult: UrlValidationResult, finalUrl: string): UrlValidationResult
/** @internal */ getRegisteredDomain(hostname: string): string   // eTLD+1 extractor (CCTLD_SECOND_LEVELS-aware)
/** @internal */ checkBrandSquat(hostname: string): boolean       // exact brand-squat detector
/** @internal */ checkTyposquat(hostname: string): boolean        // Levenshtein + digit-substitution typosquat detector
```

**Check priority order (scoring & message precedence):**

```
safeBrowsing=false             → score ≤5, safe=false  (nuclear override)
noBrandSquat=false             → score -15, safe=false
notTyposquat=false             → score cap ≤79, safe=false
notExcessiveSubdomains=false   → score cap ≤60
notSuspiciousTld=false         → score cap ≤80
notHighEntropy=false           → score cap ≤75
notNewlyRegistered=false       → score cap ≤70, safe=false
notIpAddress=false             → score -15
noUserInfo=false               → score -10
notShortener=false             → score -10
noSuspiciousKeywords=false     → score -20
notPunycode=false              → score -10
validTld=false                 → score -10
validScheme=false              → score -10
notExcessiveHyphens=false      → score -8
resolves=false                 → score cap ≤70
resolves=true                  → score +5
```

**`getRegisteredDomain` is a simplified eTLD+1 extractor** (last two labels). It does not use a public suffix list. This means `paypal.com.uk` would be treated as `com.uk` — a known limitation. Good enough for MVP brand squatting checks but would need a proper PSL library (e.g. `tldts`) for full accuracy.

**Subdomain depth threshold:** ≥5 labels. `www.example.com` (3) and `api.shop.example.com` (4) pass cleanly. `paypal.com.secure.verify.evil.com` (6) is flagged. The `safe` check in `applyHeadResult` also enforces `notExcessiveSubdomains` — a URL cannot be `safe=true` with excessive subdomain depth regardless of score.

**Suspicious TLD list rationale:** Drawn from ICANN abuse statistics and threat intelligence data. These are _risk signals_, not hard fails — legitimate services exist on these TLDs. The cap at ≤80 prevents a `score=100` clean verdict but does not auto-flag as unsafe.

**Typosquat detection:** `checkTyposquat` normalises the registered-domain label by substituting common digit/symbol lookalikes (`1→l`, `0→o`, `3→e`, `5→s`, `4→a`, etc.) then checks for an exact match or Levenshtein edit distance ≤1 against any brand in `KNOWN_BRANDS`. Only brands with ≥6 characters use the distance check — shorter brand names produce too many false positives. The cap at ≤79 forces the score into Suspicious (≤80 = Safe) regardless of all other passing checks.

**Hostname entropy:** `hasHighEntropy` computes Shannon entropy over each hostname label. Labels ≥12 chars with entropy >3.8 bits/char are consistent with DGA (Domain Generation Algorithm) malware or automated phishing infrastructure. Caps score at ≤75. Short labels (<12 chars) are excluded — short meaningful words naturally have higher entropy.

**Excessive hyphens:** Three or more hyphens in a single label (e.g. `secure-paypal-login-verify.com`) is a strong indicator of a crafted phishing domain. Deducts 8 points; does not hard-cap.

**RDAP domain age:** `checkDomainAge` queries `rdap.org` (free, no API key) for the domain's `registration` event date. Domains <30 days old get score capped at ≤70 and `safe=false`. RDAP and the HEAD request run in parallel via `Promise.all` to avoid adding latency. If RDAP times out or returns no data, the result is `null` — no penalty applied. The helper lives in `src/lib/domain-lookup.ts` (shared with the recruiter route) and must send its own `User-Agent`, because rdap.org answers 403 to Node's default one. It also limits each client to 10 requests per 10 seconds (429).

**Redirect chain analysis:** `checkResolves` now follows up to 5 redirect hops using `redirect: "manual"` + iterative fetches. If the final URL is on a different domain than the submitted URL, `validateUrlLocal` is run on the destination and the worst-case flags and score are merged via `applyRedirectResult`. This closes the shortener blindspot — a `bit.ly` to phishing page chain is now evaluated end-to-end.

**Early Google exit:** After local checks + RDAP, if `score < 50` the Safe Browsing API call is skipped entirely. URLs that are already clearly dangerous (brand squat, typosquat, new domain, etc.) don't need Google confirmation and the skipped call saves quota.

**Safe Browsing API version note:** The code uses **v4 (JSON REST)**. v5 returns protobuf by default and does not support clean JSON output with the same key. Do not upgrade to v5 without refactoring the parser. The route is correctly commented with the v4 lookup API URL. Verify it links to `https://developers.google.com/safe-browsing/v4/lookup-api` before any Safe Browsing refactor.

---

### `src/lib/smtp-cache.ts`

**Responsibility:** Redis-backed cache for SMTP provider results to avoid burning paid API credits on repeated lookups.

**Key design:**

- Cache key: `itv:smtp:{sha256(lowercase(email))}` — the raw email is never stored in Redis keys
- TTL: 604,800 seconds (7 days)
- Only caches results with `source !== "local"` — local-only results have no SMTP data worth caching
- Fully no-op when Redis is unavailable — callers receive `null` on miss

**Usage in `validate/route.ts`:**

```typescript
const cached = await getCachedSmtpResult(email);
if (cached) return NextResponse.json(cached);

const merged = mergeSmtpResult(resultWithMx, smtpResult);
void setCachedSmtpResult(email, merged); // fire-and-forget
```

`setCachedSmtpResult` must never be `await`ed in the hot path — it adds ~50ms latency for no user benefit.

---

### `src/lib/smtp-provider.ts`

**Responsibility:** Provider abstraction so ZeroBounce and Emailable are interchangeable.

**Factory function:**

```typescript
export function getSmtpProvider(): SmtpProvider | null {
  if (ZEROBOUNCE_API_KEY) return new ZeroBounceProvider(key);
  if (EMAILABLE_API_KEY) return new EmailableProvider(key);
  return null;
}
```

ZeroBounce is always preferred when both keys are present. To force Emailable, unset `ZEROBOUNCE_API_KEY`.

**Normalised result:** Both providers return `SmtpVerifyResult` with the same three boolean flags — callers never know which provider ran.

**ZeroBounce `deliverable` mapping:**

```
status="valid"    → deliverable=true
status="invalid"  → undeliverable=true
catch-all/unknown → deliverable=null, undeliverable=false
```

`null` deliverable means "we know the domain exists but can't confirm the mailbox" — the validator treats this as an uncertain signal, not a failure.

---

### `src/lib/phone-validator.ts`

**Responsibility:** Pure, synchronous local phone number analysis (no network calls) plus the carrier-result merge function.

**Public API:**

```typescript
validatePhoneLocal(phone: string): PhoneValidationResult
applyCarrierResult(local: PhoneValidationResult, carrier: CarrierData): PhoneValidationResult
getLineTypeBonus(lineType: LineType): number
```

**`validatePhoneLocal` pipeline:**

1. Leading `00` → `+` normalisation (common EU/APAC format)
2. Parse with `libphonenumber-js/max` (Google's international numbering plan)
3. US default applied when ≥7 digits present but no explicit country code
4. `isValid()` + `isPossible()` for ITU-T compliance
5. Country code + calling-code detection (240+ countries)
6. `getNumberType()` → `LineType` (`MOBILE`, `FIXED_LINE`, `VOIP`, `TOLL_FREE`, `PREMIUM_RATE`, `PAGER`, etc.)
7. US area-code → state/region lookup via `us-area-codes.ts`
8. Caribbean NANP check — +1 numbers where country ∉ `NANP_SAFE` set (US/CA/PR/GU/VI/AS/MP) receive a one-ring scam warning flag

**`applyCarrierResult` invariants:**

- `resolvedLineType` = API line type (when not `UNKNOWN`) else local type from libphonenumber
- Old line-type score bonus is subtracted, new one added, plus `+10` for API-confirmed active
- When `lineTypeChanged = true`, `buildLabel`/`buildMessage`/`buildFlags` are called to rebuild the human-readable output
- The Caribbean NANP flag from local analysis is _always preserved_ through the merge — the carrier API doesn't know about one-ring scam geography
- `flags` is always a new `[...spread]` array — never mutated from the input result

**`NANP_SAFE`** is a `Set<string>` of two-letter country codes that legitimately share the `+1` prefix. NANP countries outside this set trigger the one-ring warning.

---

### `src/lib/carrier-provider.ts`

**Responsibility:** Pluggable carrier lookup abstraction. Returns carrier name, line type, active status, and location from whichever provider is configured.

**Factory:**

```typescript
export function getCarrierProvider(): CarrierProvider | null {
  if (ABSTRACT_API_PHONE_KEY) return new AbstractApiProvider(key);
  if (NUMVERIFY_API_KEY) return new NumverifyProvider(key);
  return null;
}
```

AbstractAPI is always preferred when both keys are present. Returns `null` when neither key is configured — callers skip the carrier enrichment step entirely.

**AbstractAPI (`phoneintelligence.abstractapi.com/v1/`):**

- `phone_carrier.name` → carrier name
- `phone_carrier.line_type` + `phone_validation.is_voip` → type (is_voip=true overrides line_type — authoritative VoIP signal)
- `phone_validation.line_status === "active"` → active flag
- `phone_location.region` (suburb/city) + `.city` (state/province) combined as location string

**NumVerify (`http://apilayer.net/api/validate`):**

- Free tier requires **HTTP** not HTTPS — code uses `http://apilayer.net` explicitly
- `line_type` string is normalised via `normalizeLineType()` before returning
- `valid === true` maps to active flag

**`normalizeLineType(raw: string): LineType`:**

Strips `[-_ ]` from the raw string, lowercases it, then maps via a lookup object to `LineType` enum values. Critical mappings:

| Raw string               | After strip/lower     | Result                   |
| ------------------------ | --------------------- | ------------------------ |
| `"fixed-line"`           | `"fixedline"`         | `"FIXED_LINE"`           |
| `"fixed-line-or-mobile"` | `"fixedlineormobile"` | `"FIXED_LINE_OR_MOBILE"` |
| `"mobile"`               | `"mobile"`            | `"MOBILE"`               |
| `"voip"`                 | `"voip"`              | `"VOIP"`                 |
| unknown strings          | any                   | `"UNKNOWN"`              |

The `FIXED_LINE_OR_MOBILE` case is critical — NumVerify commonly returns this for landlines in many countries. Missing it would silently produce `UNKNOWN` and fall back to the libphonenumber guess.

---

### `src/lib/phone-cache.ts`

**Responsibility:** Redis-backed cache for carrier API results to conserve the low free monthly quotas (250 AbstractAPI / 100 NumVerify).

**Key design:**

- Cache key: `itv:phone:{sha256(e164)}` — E.164 format from libphonenumber is already normalised, no extra stripping needed
- TTL: 2,592,000 seconds (30 days) — carrier assignments are stable; 30x longer than SMTP cache
- Only caches results with `source !== "local"` — local-only results have no carrier data worth caching
- Fully no-op when Redis is unavailable — callers receive `null` on miss

**Usage in `validate-phone/route.ts`:**

```typescript
const cached = await getCachedPhoneResult(e164);
if (cached) return NextResponse.json({ ...cached, input: phone }); // re-stamp current input

const enriched = applyCarrierResult(local, carrierData);
void setCachedPhoneResult(e164, enriched); // fire-and-forget
```

Re-stamping `input` on a cache hit is critical — without it, the UI echoes the _first_ caller's typed string to _every_ subsequent request that hits the same cache entry.

---

### `src/lib/rate-limit.ts`

**Responsibility:** Upstash-backed rate limiting for all API routes. Also exports `getRedis()` — the shared Redis client used by `smtp-cache` and the text route cache.

**Limiters:**

| Limiter             | Algorithm      | Limit         | Used by                                                                                                                       |
| ------------------- | -------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `_limiter`          | Sliding window | 20 req/min/IP | `/api/validate`, `/api/validate-url`, `/api/validate-phone`, `/api/debunk/text`, `/api/debunk/recruiter`, `/api/debunk/image` |
| `_dailyTextLimiter` | Fixed window   | 20 req/day/IP | `/api/debunk/text`, `/api/debunk/recruiter`                                                                                   |

**Key prefixes:** `itv:rl:{ip}` for per-minute; `itv:daily:text:{ip}` for per-day.

**Shared key space:** The per-minute limiter is shared across all API tools. 20 requests/minute covers combined tool usage per IP — intentional to simplify management.

---

### `src/lib/llm-client.ts`

**Responsibility:** Thin singleton wrapper around the Anthropic SDK.

**Model, token and effort configuration:** All are overridable via environment variables — no code change needed to switch models:

```
ANTHROPIC_MODEL      — default: claude-haiku-5-5
ANTHROPIC_MAX_TOKENS — default: 2048 (includes thinking)
ANTHROPIC_EFFORT     — low | medium | high | max (not sent when unset)
```

Thinking counts toward the token cap on Claude 5.x, so don't lower it to save money: the answer gets cut off and the route returns 502. Leave `ANTHROPIC_EFFORT` unset for models that don't support it, such as Haiku 4.5. The `.env.example` has commented examples.

**`getModelLabel()`** derives a human-readable name from the model string for display in the result card:

```
claude-haiku-5-5          → "Claude Haiku 5.5"
claude-haiku-4-5-20251001 → "Claude Haiku 4.5"
claude-3-5-sonnet-20241022 → "Claude 3.5 Sonnet"
```

Algorithm: strip `claude-` prefix, strip trailing date (`-YYYYMMDD`), merge consecutive digit segments with `.`, capitalise non-numeric parts.

**`callClaude` returns `null` when unconfigured** — the text route handles this with an error response. Never throws for "no key" — only for API/network failures, refusals, and responses with no text.

**30-second timeout:** `AbortSignal.timeout(30_000)` is passed to every Claude call. If Claude doesn’t respond within 30 s the request is aborted and the route returns 502.

---

### `src/app/api/debunk/text/route.ts`

**Responsibility:** Text/SMS scam detection API. The most operationally expensive route (LLM calls).

**Pipeline order (critical):**

1. Per-minute rate limit
2. LLM configured check
3. Zod validation
4. **Cache lookup** ← cache hits return here; daily spend cap is NOT consumed
5. Per-day LLM spend cap (only reached on cache miss)
6. Delimiter sanitisation — strip `[MSG]`/`[/MSG]` from user input
7. Wrap in `[MSG]...{/MSG]` and call Claude (30 s timeout)
8. Parse + Zod validate Claude JSON
9. `coerceRiskScore()` — enforce cross-field consistency
10. Cache write (fire-and-forget)
11. Return result with `modelLabel`

**Prompt injection hardening:** `[MSG]`/`[/MSG]` tags are stripped from the user’s input _before_ wrapping, by `wrapUntrusted()` in `src/lib/llm-untrusted.ts`. It repeats until none remain, because removing a tag can join the text around it into a new one. A user submitting those literal strings cannot break the trust boundary that the system prompt uses to isolate untrusted input from instructions.

**`coerceRiskScore`:** Ensures `classification` and `riskScore` are consistent. Claude can return a conflicting pair (e.g. `scam` with `riskScore: 30`). The coercer fixes this:

- `scam` / `smishing` → `Math.max(riskScore, 60)`
- `legit` → `Math.min(riskScore, 40)`
- `spam` / `suspicious` → unchanged

**`safe` guard uses two conditions:**

- `riskScore < SAFE_RISK_THRESHOLD` (50, exported constant from `text-debunker.ts`)
- `classification` not in `DANGEROUS_CLASSIFICATIONS` (Set: `{"scam", "smishing"}`)

Both must be true for `safe = true`. This prevents `safe=true` being returned for a scam with a borderline risk score.

**Cache normalisation:** The cache key hashes `lowercase + whitespace-collapsed` text. Viral scam messages copied with minor formatting differences map to the same cache key.

**Zod validation of Claude’s response:** If Claude returns malformed JSON or missing fields, the route returns 502. This prevents schema drift from silently serving bad data to the UI.

> ⚠️ **Spend cap reminder:** The Anthropic console spend cap is the _only_ hard stop on LLM costs. The per-day Redis rate limit (20/IP) reduces exposure but rotating IPs can bypass it. Set the cap in the Anthropic console before going viral.

---

### `src/app/layout.tsx`

**Responsibility:** Root layout — fonts, global metadata, `WebApplication` JSON-LD, AdSense script, Vercel Analytics, cookie consent.

**AdSense script is conditionally injected** — if `NEXT_PUBLIC_ADSENSE_ID` is blank, no script tag is emitted. This matters during the AdSense review period.

**CSP is set in `next.config.ts`** (as `headers()`), not in the layout. The layout only controls the visible HTML shell.

---

### `src/components/CheckShell.tsx`

**Responsibility:** Shared page wrapper for all `/check/*` tool pages. Server component — no state, no client bundle. Provides: breadcrumb nav, centred logo, tool hero section.

---

## 5. Maintenance & Operations Guide

### How to Add a New Tool

1. Create `src/app/check/{tool}/layout.tsx` with `FAQPage` JSON-LD and tool-specific metadata.
2. Create `src/app/check/{tool}/page.tsx` with `CheckShell` wrapping the tool's form component.
3. Create `src/app/api/{tool}/route.ts` with the validation pipeline (rate limit → validate → respond).
4. Create `src/lib/{tool}-validator.ts` with pure synchronous logic + merge helpers.
5. Create result type in a shared types file (or alongside the validator).
6. Create `src/components/{Tool}ResultCard.tsx` for the result UI.
7. Add the tool card to `src/app/page.tsx`'s `tools` array.
8. Add `__tests__/{tool}-validator.test.ts` with at minimum one test per exported function.
9. Run `npm run build` — verify route count increases by 2 (static page + API route).

### How to Fix Bugs

**Debugging validator scoring bugs:**

```typescript
// In any test file or quick script:
import {
  validateEmailLocal,
  applyMxResult,
  mergeSmtpResult,
} from "@/lib/email-validator";
const r1 = validateEmailLocal("user@gmail.con");
const r2 = applyMxResult(r1, true);
// inspect r2.score, r2.checks, r2.suggestion at each stage
```

Each pipeline stage returns an immutable snapshot — you can log any intermediate result independently.

**Common failure modes:**

| Symptom                                        | Likely cause                                                                                             |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Score is 100 for an address with a `.con` typo | Typo cap escaped in `applyMxResult` or `mergeSmtpResult`                                                 |
| `valid: true` on an address with a garbage TLD | `validTld` missing from `mergeSmtpResult`'s valid formula                                                |
| Text tool returns 502                          | Claude returned malformed JSON — check `DebunkResponseSchema` against model response                     |
| Text tool returns "not configured"             | `ANTHROPIC_API_KEY` missing or blank in env                                                              |
| Rate limit fires in local dev                  | `UPSTASH_REDIS_*` vars set — either clear them or use a dev Redis DB                                     |
| SMTP cache never hits                          | Email normalisation mismatch, Redis TTL expired, or `result.source === "local"`                          |
| Safe Browsing returns 401                      | API key not enabled for "Safe Browsing API" in Google Cloud Console                                      |
| Phone tool returns local result only           | `ABSTRACT_API_PHONE_KEY` and `NUMVERIFY_API_KEY` both absent — local-only mode                           |
| AbstractAPI returns 401                        | Wrong product — key must be for `phoneintelligence.abstractapi.com`, not `phonevalidation`               |
| NumVerify returns `https_access_restricted`    | Free tier requires HTTP, not HTTPS — the code already uses `http://apilayer.net`; check key is free-tier |
| VOIP number shown as FIXED_LINE_OR_MOBILE      | Carrier API not called (no key), or `is_voip` field missing from response                                |
| Phone score wrong after carrier enrichment     | `applyCarrierResult` swaps old line-type bonus out — verify `getLineTypeBonus` returns correct delta     |
| Phone cache input shows wrong format           | Cache hit must re-stamp `input: phone` from current request — verify route does this                     |

### Testing Strategy

All tests live in `__tests__/` and are pure unit tests — no network, no Redis, no filesystem. External dependencies are mocked via Jest (`jest.mock`).

**Current suite:**

| File                        | Tests | Pattern                                                                                                                                                                                                             |
| --------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `email-validator.test.ts`   | 150   | One `describe` per validator concept; explicit bug-regression suites labelled `[Bug N regression]`                                                                                                                  |
| `url-validator.test.ts`     | 113   | One `describe` per check; dedicated suites for `getRegisteredDomain`, `checkBrandSquat`, `checkTyposquat`, `applyRdapResult`, `applyRedirectResult`, entropy, hyphens, IP edge cases, and scoring-order regressions |
| `phone-validator.test.ts`   | 70    | One `describe` per concept: format parsing, validity, country detection, line-type scoring, flags, `applyCarrierResult` (score swap, VOIP reclassification, immutability), Caribbean NANP, area-code location       |
| `debunk-text-route.test.ts` | 50    | Mocked `callClaude` and Redis; covers rate limit, cache hit/miss, bad JSON, injection, delimiter sanitisation, coerceRiskScore, safe guard, cache-bypasses-daily-limit                                              |
| `llm-client.test.ts`        | 12    | Mocked Anthropic SDK; covers a thinking block before the answer, no text, refusal, cut-off, env overrides, model labels                                                                                             |
| `smtp-cache.test.ts`        | 15    | Mocked Redis; covers hash correctness, TTL, local-source no-op, error resilience                                                                                                                                    |

**To extend tests:** Follow the existing `describe`/`test` pattern. For a new check in `url-validator.ts`, add a new `describe("new check name")` block with: one passing case, one failing case, score assertion, flag-text assertion, and message assertion.

**Coverage:** Run `npm run test:coverage` → `coverage/lcov-report/index.html`.

### Logging & Observability

All logging uses `console.log` / `console.warn` / `console.error` — visible in Vercel function logs.

| Log line                                          | Meaning                                                                          |
| ------------------------------------------------- | -------------------------------------------------------------------------------- |
| `[validate] Cache hit for {domain}`               | SMTP Redis cache served the result                                               |
| `[validate] Using {provider.name} provider`       | Which SMTP provider was invoked                                                  |
| `[validate] {provider.name} error: ...`           | SMTP API call failed; fell back to MX result                                     |
| `[validate-url] Safe Browsing API error: ...`     | GSB call failed; result capped at ≤75                                            |
| `[debunk/text] Cache read failed: ...`            | Redis error on text cache GET; non-fatal                                         |
| `[debunk/recruiter] ...`                          | Claude call failed or replied in the wrong format; never includes submitted text |
| `[smtp-cache] get/set error: ...`                 | Redis error on SMTP cache; non-fatal                                             |
| `[validate-phone] Cache hit for {e164}`           | Phone carrier Redis cache served the result                                      |
| `[validate-phone] Using {provider.name} provider` | Which carrier provider was invoked                                               |
| `[validate-phone] carrier lookup error: ...`      | Carrier API call failed; result returned without enrichment                      |
| `[phone-cache] get/set error: ...`                | Redis error on phone cache; non-fatal                                            |

**Monitoring to set up:**

- **ZeroBounce dashboard:** Track monthly free credit consumption (100/month)
- **AbstractAPI dashboard:** Track monthly phone lookup credit consumption (250/month)
- **NumVerify dashboard:** Track monthly fallback credit consumption if used (100/month)
- **Upstash dashboard:** SMTP + phone cache hit/miss ratio — high hit rate saves credits
- **Anthropic dashboard:** Daily token spend — should be well below the $20 cap
- **Vercel function logs:** Watch for 429s (rate limit hits) and 502s (Claude schema failures)

### Deployment

Hosted on Vercel. Deployment is automatic on push to `main`.

```
main branch  → Vercel production deploy (isthisvalid.com)
feat/* branches → Vercel preview URLs (auto-generated)
```

**Pre-merge checklist:**

- [ ] `npm run build` exits 0
- [ ] `npm test` — all tests pass
- [ ] `npm run lint` — no new errors
- [ ] New env vars added to Vercel project settings + `.env.example`
- [ ] Branch protection: **`main` = PRODUCTION — never push directly to `main`**. All changes (including docs, chores, and formatting) must go through a feature branch and PR. Wait for approval before merging.

> ℹ️ Formatting is handled automatically by the pre-commit hook — you do not need to run Prettier manually before merging.

**CI:** Every PR targeting `main` automatically runs the GitHub Actions workflow (`.github/workflows/ci.yml`): type-check → tests → build. The PR cannot be merged until all three pass. `npm run build` and `npm test` locally before pushing is still good practice — it gives you faster feedback than waiting for CI.

### Known Issues & Technical Debt

| Issue                                               | Severity   | Notes                                                                                                                                                                                                                                       |
| --------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ~~No CI/CD pipeline~~ ✅ Resolved                   | ~~Medium~~ | GitHub Actions CI workflow added (`.github/workflows/ci.yml`): type-check → tests → build runs on every PR. Required status check gates merges to `main`.                                                                                   |
| `getRegisteredDomain` is not PSL-aware              | Low        | Uses a curated `CCTLD_SECOND_LEVELS` list (100+ entries: `co.uk`, `com.au`, `co.jp`, `co.in` …) instead of a full PSL. Covers the most common registries; exotic ccTLDs may still be misclassified. Replace with `tldts` for full coverage. |
| Rate limiter key space is shared                    | Low        | All three tools consume from the same 20/min bucket per IP. Heavy URL checking can block email checking. Consider per-tool prefixes.                                                                                                        |
| No integration tests                                | Low        | All tests are unit; end-to-end API behaviour (including Redis, real DNS) is untested                                                                                                                                                        |
| Text tool has no streaming                          | Low        | Claude response is buffered. Long messages create latency. SSE streaming would improve UX.                                                                                                                                                  |
| `safe` verdict does not hard-fail on `!validScheme` | Low        | An FTP URL can score ≥80 if all other checks pass; `safe` would be `true`. Should add `checks.validScheme` to the `safe` formula.                                                                                                           |

---

## 6. Code Standards & Conventions

### Naming

- **Files:** `kebab-case.ts` for lib/components; `page.tsx` / `route.ts` / `layout.tsx` for App Router conventions
- **Types/interfaces:** `PascalCase` (`EmailValidationResult`, `SmtpVerifyResult`)
- **Functions:** `camelCase` (`validateEmailLocal`, `computeScore`)
- **Constants (module-level Sets/Maps):** `SCREAMING_SNAKE_CASE` (`ROLE_PREFIXES`, `TYPO_MAP`)
- **React components:** `PascalCase` file and export (`CheckShell.tsx`)

### Error Handling

- API routes never throw to the framework — all errors are caught and translated to `NextResponse.json({ error: "..." }, { status: NNN })`
- Lib functions that can fail (network calls) either return `null` on failure or throw — callers decide which flavour they need
- Redis errors are always `catch`ed and `console.warn`ed — never fatal; always no-op on failure

### Formatting

- 2-space indentation
- Trailing commas everywhere
- Double quotes in JSX attributes
- Tailwind class order: layout → spacing → colour → state modifiers
- **Prettier enforced via pre-commit hook** — `husky` + `lint-staged` run `prettier --write` on staged files before every commit. Config in `.prettierrc`. No manual formatting steps required; never manually reformat a file without committing the result.

### ESLint

Standard `eslint-config-next` with TypeScript rules. Notable active rules:

- `@typescript-eslint/no-explicit-any` — in effect; `Record<string, any>` requires explicit `// eslint-disable-next-line`
- `@typescript-eslint/no-unused-vars` — `void email` pattern used in `buildMessage` to suppress

---

## 7. Glossary & Quick Reference

### Domain Terms

| Term                  | Definition                                                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Local check**       | Synchronous validation using only regex, Sets, and Maps — no network calls                                                     |
| **MX check**          | DNS lookup for the domain's Mail Exchanger records — confirms a mail server exists                                             |
| **SMTP verification** | Paid API call to ZeroBounce or Emailable that probes the actual mailbox                                                        |
| **Typo cap**          | Score ceiling of 65 applied when a domain matches a known typo (e.g. `gmail.con`). Only lifted when `apiDeliverable === true`. |
| **Early exit**        | Returning from the API route before calling paid APIs, saving credits (e.g. when syntax is invalid or MX is absent)            |
| **Source**            | Field indicating how far the pipeline ran: `"local"` → `"emailable"` / `"zerobounce"` / `"safe-browsing"`                      |
| **eTLD+1**            | Effective top-level domain + one label (e.g. `example.com` from `shop.example.com`). Used in brand squat detection.            |
| **Smishing**          | SMS phishing — a text message designed to trick the recipient into sharing credentials or clicking malware links               |
| **Brand squatting**   | Registering a domain that includes a well-known brand name to impersonate it (e.g. `paypal-secure.net`)                        |
| **Punycode**          | ACE encoding of international domain names (e.g. `xn--pple-43d.com`). Often used in homograph phishing attacks.                |

### One-Liners

```bash
# Run a single test file
npx jest __tests__/email-validator.test.ts --no-coverage

# Run tests matching a pattern
npx jest -t "typo score cap"

# Check for TypeScript errors without building
npx tsc --noEmit

# Create a new feature branch (standard workflow)
git checkout -b feat/my-feature

# Stage and commit
git add <files>
git commit -m "feat: description"
# Then wait for push approval before running git push

# See all branches
git branch -a
```

### External Docs

| Service                 | Link                                                             |
| ----------------------- | ---------------------------------------------------------------- |
| ZeroBounce API          | https://www.zerobounce.net/docs/email-validation-api-quickstart/ |
| Emailable API           | https://emailable.com/docs/api                                   |
| Google Safe Browsing v4 | https://developers.google.com/safe-browsing/v4/lookup-api        |
| Anthropic Messages API  | https://docs.anthropic.com/en/api/messages                       |
| Upstash Ratelimit       | https://github.com/upstash/ratelimit-js                          |
| Upstash Redis (REST)    | https://docs.upstash.com/redis                                   |
| Next.js App Router      | https://nextjs.org/docs/app                                      |
| Zod v4                  | https://zod.dev                                                  |

### Documentation Still Needed

- **Runbook** — no incident response doc exists. Recommend a brief section covering: "ZeroBounce credits exhausted", "Anthropic spend cap hit", "Redis outage", "Safe Browsing quota reached".
- **`ROADMAP.md`** — exists; verify it still reflects current Phase 2 priorities (image tool).
