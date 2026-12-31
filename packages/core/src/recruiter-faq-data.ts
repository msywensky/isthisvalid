export interface RecruiterFaqEntry {
  question: string;
  answer: string;
}

export const RECRUITER_FAQ_DATA: RecruiterFaqEntry[] = [
  {
    question: "How do I check a suspicious recruiter email?",
    answer:
      "Paste the sender's email address and their message. We check the address itself (free provider, disposable service, lookalike or newly registered domain) and use AI to look for risk signals in the message, such as requests for money, ID documents or unpaid work. You get a caution level, the signals we found, and what to do next.",
  },
  {
    question: "Is it normal for a recruiter to ask for a Statement of Purpose?",
    answer:
      "Not before a first conversation. A Statement of Purpose is usually part of a university application. Recruiters normally ask for a resume and then a short call. Be careful if the request comes with an offer of paid help to write it.",
  },
  {
    question: "Do real recruiters use Gmail addresses?",
    answer:
      "Some independent recruiters do, so we treat it as a small signal on its own. Most write from their company's or agency's domain. If you're unsure, ask for a reply from a company address or find the job on the employer's own careers page.",
  },
  {
    question: "What should a recruiter never ask me for?",
    answer:
      "Money, for any reason. That includes training fees, equipment, background checks, or depositing a check and sending part of it on. Don't share your Social Security number, ID documents or bank details until you have a signed offer from an employer you've verified.",
  },
  {
    question: "Does Low Caution mean the recruiter is genuine?",
    answer:
      "No. It means we found few or none of the signals we look for. A careful imitation can look ordinary, so always confirm the job through the company's own website before you share personal details.",
  },
  {
    question: "Is anything I paste stored?",
    answer:
      "We don't store the sender's address, the company or the message. The message, the company and the sender's domain are sent to Anthropic's Claude for analysis, and the domain is looked up in public DNS and registration records. See our privacy policy for details.",
  },
  {
    question: "The message came through LinkedIn or WhatsApp. Can I check it?",
    answer:
      "This tool needs a sender's email address. For messages without one, use our Text / SMS checker instead.",
  },
];
