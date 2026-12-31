import type { Metadata } from "next";
import Script from "next/script";
import { RECRUITER_FAQ_DATA } from "@/lib/recruiter-faq-data";

const SITE_URL = "https://isthisvalid.com";

export const metadata: Metadata = {
  title: "Recruiter Email Checker",
  description:
    "Check a suspicious recruiter email or job offer. We check the sender's address and flag risk signals like fees, ID requests or a Statement of Purpose. Free, no signup.",
  keywords: [
    "check suspicious recruiter email",
    "recruiter asking for Statement of Purpose",
    "fake recruiter check",
    "fake executive recruiter check",
    "is this recruiter real",
    "job offer checker",
    "recruiter email checker",
  ],
  openGraph: {
    title: "Recruiter Email Checker — Is This Valid?",
    description:
      "Is that recruiter for real? Check the sender and the message for risk signals — free, no signup.",
    url: `${SITE_URL}/check/recruiter`,
  },
  alternates: { canonical: `${SITE_URL}/check/recruiter` },
};

export default function RecruiterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {children}
      <Script
        id="schema-recruiter-faq"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: RECRUITER_FAQ_DATA.map((item) => ({
              "@type": "Question",
              name: item.question,
              acceptedAnswer: {
                "@type": "Answer",
                text: item.answer,
              },
            })),
          }),
        }}
      />
    </>
  );
}
