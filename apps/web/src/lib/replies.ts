/**
 * Matching company e-mails to tracked applications, and reading what they say. Pure functions, so they
 * are easy to test; the Gmail calls live in gmail.ts.
 */

export type ReplyKind = "interview" | "rejection" | "offer" | "reply";

export type MailMeta = { id: string; threadId: string; from: string; subject: string; snippet: string; date: string };

export const REPLY_LABELS: Record<ReplyKind, string> = {
  interview: "Interview invite",
  rejection: "Rejected",
  offer: "Offer",
  reply: "Reply",
};

// Job boards and alert services mention many companies; their e-mails are never a company's reply.
const NOISE_SENDERS = [
  "linkedin.com", "indeed.com", "glassdoor.com", "ziprecruiter.com", "remoteok.com", "remotive.com", "weworkremotely.com",
  "himalayas.app", "jobicy.com", "arbeitnow.com", "rozee.pk", "wellfound.com", "angel.co", "monster.com", "google.com",
  "medium.com", "substack.com", "github.com",
];

const STOP = new Set(["inc", "llc", "ltd", "limited", "gmbh", "corp", "corporation", "co", "company", "the", "group", "technologies", "technology", "labs", "fictional", "pvt", "private"]);

/** The words that identify a company, e.g. "Acme Labs Inc." → ["acme"]. */
export function companyKeys(company: string): string[] {
  return company
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOP.has(w));
}

function senderDomain(from: string): string {
  const m = from.match(/@([a-z0-9.-]+)/i);
  return m ? m[1].toLowerCase() : "";
}

export function isNoise(from: string): boolean {
  const domain = senderDomain(from);
  return NOISE_SENDERS.some((d) => domain === d || domain.endsWith(`.${d}`)) || /no-?reply@.*(alert|digest|newsletter)/i.test(from);
}

/** True when the e-mail comes from, or clearly names, this company. */
export function mailMatchesCompany(mail: Pick<MailMeta, "from" | "subject">, company: string): boolean {
  if (isNoise(mail.from)) return false;
  const keys = companyKeys(company);
  if (!keys.length) return false;
  const from = mail.from.toLowerCase();
  const subject = mail.subject.toLowerCase();
  const main = keys[0];
  return from.includes(main) || keys.every((k) => subject.includes(k));
}

const RX = {
  offer: /\b(offer letter|pleased to offer|job offer|extend (?:you )?an offer)\b/i,
  rejection: /\b(unfortunately|not (?:be )?moving forward|decided to (?:move|proceed) with other|other candidates|not selected|position has been filled|regret to inform|won'?t be progressing)\b/i,
  interview: /\b(interview|schedule (?:a|some) time|book a (?:call|slot|time)|availability|next (?:step|round)s?|calendly|technical (?:test|assessment)|take-?home|coding challenge|phone screen|chat with)\b/i,
};

/** What the e-mail most likely is. Offers and rejections win over "interview", which is a common word. */
export function classifyReply(subject: string, snippet: string): ReplyKind {
  const text = `${subject}\n${snippet}`;
  if (RX.offer.test(text)) return "offer";
  if (RX.rejection.test(text)) return "rejection";
  if (RX.interview.test(text)) return "interview";
  return "reply";
}

/** The tracker stage a reply moves an application to, or null to leave it. Never moves backwards. */
export function stageAfterReply(current: string, kind: ReplyKind): "interview" | "offer" | "rejected" | null {
  if (current === "offer" || current === "rejected") return null;
  if (kind === "offer") return "offer";
  if (kind === "rejection") return "rejected";
  if (kind === "interview" && (current === "applied" || current === "saved")) return "interview";
  return null;
}

/** A Gmail search that finds possible replies from one company since the user applied. */
export function gmailQuery(company: string, since: Date): string {
  const keys = companyKeys(company);
  const after = Math.floor(since.getTime() / 1000);
  const words = keys.length ? keys.map((k) => `"${k.replace(/"/g, "")}"`).join(" ") : `"${company.replace(/"/g, "")}"`;
  return `${words} after:${after} -from:me -category:promotions -category:social`;
}
