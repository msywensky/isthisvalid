import type { Metadata } from "next";
import PolicyLayout, { PolicySection } from "@/components/PolicyLayout";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Privacy policy for IsThisValid.com — what data we collect, how we use it, and your rights under GDPR and CCPA.",
  robots: { index: true, follow: true },
};

const LAST_UPDATED = "December 30, 2026";
const CONTACT_EMAIL = "privacy@isthisvalid.com";

export default function PrivacyPage() {
  return (
    <PolicyLayout title="Privacy Policy" lastUpdated={LAST_UPDATED}>
      <PolicySection title="1. Overview">
        <p>
          IsThisValid.com (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or
          &ldquo;us&rdquo;) operates a free suite of verification tools,
          including an email validator, a URL safety checker, a text / SMS scam
          detector, a phone number checker, an image authenticity checker, a QR
          code scanner, and a recruiter checker. This Privacy Policy explains
          what information we collect when you use our site, how we use it, and
          the rights you have over your data.
        </p>
        <p>
          We are committed to processing as little personal data as possible. We
          do not require accounts, logins, or registrations to use this service.
        </p>
      </PolicySection>

      <PolicySection title="2. Information We Collect">
        <p>
          <strong className="text-white">Email addresses you submit.</strong>{" "}
          When you enter an email address into the validation tool, that address
          is sent to our server solely to perform the requested validation
          check. We do not log or permanently store submitted email addresses.
          However, to avoid redundant calls to paid third-party verification
          APIs, a cryptographic hash (SHA-256) of a normalised version of the
          submitted email address may be cached in Upstash Redis for up to 7
          days. This hash is one-way and cannot be used to reconstruct the
          original email address. The cache entry stores only the verification
          result (deliverable / undeliverable / disposable) alongside the hash;
          the raw address is never written to Redis.
        </p>
        <p>
          <strong className="text-white">URLs you submit.</strong> When you
          enter a URL into the URL checker, that URL is sent to our server and
          forwarded to the Google Safe Browsing API solely to perform a safety
          check. We do not store submitted URLs after the check is complete.
        </p>
        <p>
          <strong className="text-white">Text messages you submit.</strong> When
          you paste a text or SMS message into the scam detector, that message
          text is sent to our server and forwarded to the Anthropic API (see
          Third-Party Services below) for AI analysis. We do not permanently
          store the raw message text. A cryptographic hash (SHA-256) of a
          normalised version of the message may be cached in Upstash Redis for
          up to 24 hours to avoid redundant API calls for identical inputs; the
          hash is one-way and cannot be used to reconstruct the original
          message.
        </p>
        <p>
          <strong className="text-white">Recruiter messages you submit.</strong>{" "}
          When you use the recruiter checker, the sender&apos;s email address,
          the company name (if you enter one) and the message are sent to our
          server. We forward the message, the company name and the domain part
          of the address to the Anthropic API for AI analysis, but not the full
          address. Unless it belongs to a common free email provider, we also
          look up that domain in public DNS and in domain registration records
          through rdap.org. We do not store or cache the address, the company
          name, the message or the result.
        </p>
        <p>
          <strong className="text-white">Phone numbers you submit.</strong> When
          you enter a phone number into the phone checker, that number is sent
          to our server for validation. If our AbstractAPI integration is
          enabled, the number is forwarded to AbstractAPI solely to retrieve
          carrier and line-status data. We do not permanently store submitted
          phone numbers. To avoid redundant calls to paid carrier APIs, only a
          cryptographic hash (SHA-256) of the E.164-normalised number may be
          cached in Upstash Redis for up to 30 days. This hash is one-way and
          cannot be used to reconstruct the original number. The cache entry
          stores only the carrier and line-type result; the raw number is never
          written to Redis.
        </p>
        <p>
          <strong className="text-white">Images you submit.</strong> When you
          upload an image to the image authenticity checker, the image bytes are
          sent to our server and forwarded to the SightEngine API solely to
          determine whether the image is AI-generated. We do not permanently
          store submitted images. A cryptographic hash (SHA-256) of the raw
          image bytes may be cached in Upstash Redis for up to 24 hours to avoid
          redundant calls to SightEngine for identical images; only the hash and
          the analysis result are cached, never the image itself.
        </p>
        <p>
          <strong className="text-white">QR codes you scan.</strong> The QR code
          scanner runs entirely in your browser. Uploaded images and live camera
          frames are decoded locally using client-side JavaScript and are never
          uploaded to our server or any third party. If the decoded content is a
          URL, that URL (not the image or camera frame) is sent to our URL
          safety checker as described above. Other decoded content (Wi-Fi
          credentials, phone numbers, email addresses, plain text) is displayed
          to you locally and is never transmitted anywhere or acted upon
          automatically.
        </p>
        <p>
          <strong className="text-white">Server logs.</strong> Like all web
          servers, our hosting provider (Vercel) may retain standard HTTP access
          logs (IP address, browser type, referring URL, timestamp) for up to 30
          days for security and debugging purposes. These logs are governed by{" "}
          <a
            href="https://vercel.com/legal/privacy-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-orange-400 hover:underline"
          >
            Vercel&apos;s Privacy Policy
          </a>
          .
        </p>
        <p>
          <strong className="text-white">Cookies and local storage.</strong> We
          store a single cookie-consent preference in your browser&apos;s{" "}
          <code className="font-mono text-xs bg-zinc-800 px-1 rounded">
            localStorage
          </code>{" "}
          to remember whether you have accepted our cookie policy. We do not use
          any first-party tracking cookies ourselves.
        </p>
      </PolicySection>

      <PolicySection title="3. Third-Party Services">
        <p>
          <strong className="text-white">Google AdSense.</strong> We may display
          advertisements served by Google AdSense in the future. If and when
          advertising is enabled, Google may use cookies and similar
          technologies to serve ads based on your prior visits to this or other
          websites. Google&apos;s use of advertising cookies enables it and its
          partners to serve ads based on your visit to our site and/or other
          sites on the Internet.
        </p>
        <p>
          You may opt out of personalised advertising by visiting{" "}
          <a
            href="https://www.google.com/settings/ads"
            target="_blank"
            rel="noopener noreferrer"
            className="text-orange-400 hover:underline"
          >
            Google Ad Settings
          </a>{" "}
          or{" "}
          <a
            href="https://www.aboutads.info/choices/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-orange-400 hover:underline"
          >
            www.aboutads.info
          </a>
          . For more information, see{" "}
          <a
            href="https://policies.google.com/technologies/ads"
            target="_blank"
            rel="noopener noreferrer"
            className="text-orange-400 hover:underline"
          >
            Google&apos;s advertising policies
          </a>
          .
        </p>
        <p>
          <strong className="text-white">Anthropic API (Claude AI).</strong>{" "}
          Messages you submit to the scam detector or the recruiter checker are
          forwarded to the Anthropic API for AI-powered analysis. Anthropic
          processes this data as a subprocessor on our behalf. By default,
          Anthropic does not use API inputs to train its models. It deletes API
          inputs and outputs within 30 days, except where it needs to keep them
          longer to enforce its usage policy or comply with the law. For
          details, see the{" "}
          <a
            href="https://www.anthropic.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-orange-400 hover:underline"
          >
            Anthropic Privacy Policy
          </a>
          .
        </p>
        <p>
          <strong className="text-white">Google Safe Browsing API.</strong> URLs
          you submit to the URL checker are forwarded to the Google Safe
          Browsing API to detect known phishing and malware sites. Google
          processes this data as a subprocessor. See the{" "}
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-orange-400 hover:underline"
          >
            Google Privacy Policy
          </a>{" "}
          for details.
        </p>
        <p>
          <strong className="text-white">AbstractAPI (Phone).</strong> When our
          AbstractAPI integration is enabled, phone numbers you submit to the
          phone checker are forwarded to AbstractAPI solely to retrieve carrier
          name, line type, ported status, and line-active information.
          AbstractAPI processes this data as a data processor on our behalf. For
          details, see the{" "}
          <a
            href="https://www.abstractapi.com/legal/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-orange-400 hover:underline"
          >
            AbstractAPI Privacy Policy
          </a>
          .
        </p>
        <p>
          <strong className="text-white">Upstash Redis.</strong> We use Upstash
          Redis to enforce rate limits and to cache results for the email
          validator, phone checker, and AI text analysis tool. Email
          verification results are cached as one-way SHA-256 hashes with a 7-day
          TTL. Phone carrier results are cached as one-way SHA-256 hashes with a
          30-day TTL. AI analysis results are cached as one-way SHA-256 hashes
          with a 24-hour TTL. No personally identifiable information is written
          to Upstash in a form that can be reconstructed. See the{" "}
          <a
            href="https://upstash.com/trust/privacy.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="text-orange-400 hover:underline"
          >
            Upstash Privacy Policy
          </a>
          .
        </p>
        <p>
          <strong className="text-white">rdap.org.</strong> The URL safety
          checker and the recruiter checker send a domain name (never the full
          URL or email address) to rdap.org, a public directory of domain
          registration records, to find out when the domain was registered.
        </p>
        <p>
          <strong className="text-white">ZeroBounce API.</strong> When our
          ZeroBounce integration is enabled (preferred provider), email
          addresses you submit may be forwarded to the ZeroBounce email
          verification API solely to perform SMTP deliverability verification.
          ZeroBounce processes this data as a data processor on our behalf. For
          details, see the{" "}
          <a
            href="https://www.zerobounce.net/privacy-policy/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-orange-400 hover:underline"
          >
            ZeroBounce Privacy Policy
          </a>
          .
        </p>
        <p>
          <strong className="text-white">SightEngine API.</strong> Images you
          submit to the image authenticity checker are forwarded to the
          SightEngine API solely to determine the likelihood that the image is
          AI-generated. SightEngine processes this data as a data processor on
          our behalf. Image bytes are never persisted by us; only a one-way
          SHA-256 hash and the resulting classification are cached. For details,
          see the{" "}
          <a
            href="https://sightengine.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-orange-400 hover:underline"
          >
            SightEngine Privacy Policy
          </a>
          .
        </p>
        <p>
          <strong className="text-white">NumVerify.</strong> If our AbstractAPI
          integration is not configured, phone numbers you submit to the phone
          checker may instead be forwarded to NumVerify (fallback provider)
          solely to retrieve carrier and line-status data. NumVerify processes
          this data as a data processor on our behalf. Note that
          NumVerify&apos;s free tier only supports plain HTTP for the request it
          receives from our server (not your browser connection to us, which
          remains HTTPS). For details, see the{" "}
          <a
            href="https://numverify.com/privacy-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-orange-400 hover:underline"
          >
            NumVerify Privacy Policy
          </a>
          .
        </p>
        <p>
          <strong className="text-white">Vercel Web Analytics.</strong> We use
          Vercel&apos;s built-in, cookieless web analytics to understand
          aggregate traffic (e.g. page views and referrers). It does not use
          cookies or collect personal data tied to an individual identity. See
          the{" "}
          <a
            href="https://vercel.com/legal/privacy-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-orange-400 hover:underline"
          >
            Vercel Privacy Policy
          </a>{" "}
          for details.
        </p>
        <p>
          <strong className="text-white">Emailable API.</strong> If our
          Emailable integration is enabled, email addresses you submit may be
          forwarded to the Emailable email verification API (
          <a
            href="https://emailable.com/privacy/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-orange-400 hover:underline"
          >
            Emailable Privacy Policy
          </a>
          ) solely to perform deliverability verification. Emailable processes
          this data as a data processor on our behalf. No other data is shared.
        </p>
      </PolicySection>

      <PolicySection title="4. Cookies">
        <p>Our site may set the following cookies or local storage entries:</p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-zinc-700 text-zinc-400">
                <th className="text-left py-2 pr-4 font-semibold">Name</th>
                <th className="text-left py-2 pr-4 font-semibold">Type</th>
                <th className="text-left py-2 font-semibold">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              <tr>
                <td className="py-2 pr-4 font-mono">itv_cookie_consent</td>
                <td className="py-2 pr-4">localStorage</td>
                <td className="py-2">Stores your cookie consent choice</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono">itv_smart_input</td>
                <td className="py-2 pr-4">sessionStorage</td>
                <td className="py-2">
                  Carries what you typed from the home page to the Smart Check
                  page without putting it in the web address. Deleted the
                  instant it is read, and never sent to our servers except as
                  the check you asked for.
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono">itv_share</td>
                <td className="py-2 pr-4">Cookie (functional)</td>
                <td className="py-2">
                  Only set when you share content into IsThisValid from your
                  phone&apos;s share sheet. Holds that content for up to 60
                  seconds so the page can pick it up, then is deleted
                  immediately on read. Not used for tracking.
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono">
                  Google (_ga, _gid, etc.)
                </td>
                <td className="py-2 pr-4">Third-party cookies</td>
                <td className="py-2">
                  Ad personalisation and frequency capping — only set if and
                  when advertising is enabled, and only after consent
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          You can disable cookies at any time via your browser settings.
          Disabling advertising cookies will not affect the core functionality
          of our validation tools.
        </p>
      </PolicySection>

      <PolicySection title="5. Your Rights (GDPR / CCPA)">
        <p>
          If you are located in the European Economic Area, United Kingdom, or
          California, you have the following rights regarding your personal
          data:
        </p>
        <ul className="list-disc list-inside space-y-1 pl-2">
          <li>
            <strong className="text-white">Access</strong> — you can request a
            copy of any personal data we hold about you.
          </li>
          <li>
            <strong className="text-white">Deletion</strong> — you can request
            deletion of your personal data. Because we do not permanently store
            any submitted data (email addresses, URLs, messages, or phone
            numbers) in a recoverable form, there is typically nothing to
            delete. If Vercel access logs contain your IP address, those are
            governed by Vercel&apos;s data retention policy (up to 30 days).
          </li>
          <li>
            <strong className="text-white">Opt-out of sale</strong> — we do not
            sell personal data to third parties.
          </li>
          <li>
            <strong className="text-white">Object to processing</strong> — you
            can withdraw consent for advertising cookies at any time via the
            cookie banner or your browser settings.
          </li>
          <li>
            <strong className="text-white">Portability</strong> — you can
            request a copy of any personal data we hold in a structured,
            machine-readable format, where technically feasible.
          </li>
          <li>
            <strong className="text-white">Rectification</strong> — you can
            request correction of any inaccurate personal data we hold about
            you.
          </li>
          <li>
            <strong className="text-white">Lodge a complaint</strong> — you have
            the right to lodge a complaint with your local data protection
            authority (DPA) if you believe we have processed your personal data
            unlawfully.
          </li>
        </ul>
        <p>
          To exercise any of these rights, contact us at{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="text-orange-400 hover:underline"
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </PolicySection>

      <PolicySection title="6. Children's Privacy">
        <p>
          This service is not directed at children under the age of 13 (or 16 in
          the EEA). We do not knowingly collect personal data from children. If
          you believe a child has submitted personal data to us, please contact
          us immediately at{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="text-orange-400 hover:underline"
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </PolicySection>

      <PolicySection title="7. Data Retention">
        <p>
          We do not permanently store email addresses, phone numbers, URLs, text
          messages, recruiter messages, or images entered into any of our tools.
          Nothing from the recruiter checker is cached. Email verification
          results are cached as one-way SHA-256 hashes in Upstash Redis for up
          to 7 days; the hash cannot be used to recover the original address.
          Phone carrier results are cached as one-way SHA-256 hashes for up to
          30 days; the hash cannot be used to recover the original number. A
          short-lived cache entry (24-hour TTL) derived from a one-way hash of
          submitted text messages may also be retained in Upstash Redis solely
          to avoid redundant AI calls; it cannot be used to recover the original
          text. Image authenticity results are likewise cached as a one-way
          SHA-256 hash of the image bytes for up to 24 hours; the hash cannot be
          used to reconstruct the original image, and the image bytes themselves
          are never written to Redis. QR code content is decoded entirely in
          your browser and is never sent to our server unless it is a URL, in
          which case only the URL text is sent (see Section 2). Server access
          logs retained by Vercel are deleted within 30 days. Cookie consent
          preferences stored in your browser persist until you clear your
          browser storage.
        </p>
      </PolicySection>

      <PolicySection title="8. Affiliate Links Disclosure">
        <p>
          <strong className="text-white">Affiliate links.</strong> Some pages on
          IsThisValid.com display affiliate links to third-party products or
          services, such as email validation and online security tools. If you
          click an affiliate link and make a purchase, we may earn a commission
          at no additional cost to you. Affiliate links are shown contextually
          after certain tool results and are always labeled as such.
        </p>
        <p>
          We do not share any personal data or submitted information with
          affiliate partners. Affiliate links are provided for convenience and
          do not constitute an editorial recommendation. For questions about
          affiliate links, contact us at{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="text-orange-400 hover:underline"
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </PolicySection>

      <PolicySection title="9. Changes to This Policy">
        <p>
          We may update this Privacy Policy from time to time. The &ldquo;Last
          updated&rdquo; date at the top of this page will reflect any changes.
          Continued use of the site after changes constitutes acceptance of the
          updated policy.
        </p>
      </PolicySection>

      <PolicySection title="10. Contact">
        <p>
          For privacy-related questions or requests, contact us at:{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="text-orange-400 hover:underline"
          >
            {CONTACT_EMAIL}
          </a>
        </p>
      </PolicySection>
    </PolicyLayout>
  );
}
