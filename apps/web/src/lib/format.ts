import type { Eligibility, Field, Level } from "./types";

export const FIELD_LABELS: Record<Field, string> = {
  frontend: "Frontend",
  backend: "Backend",
  fullstack: "Full stack",
  mobile: "Mobile",
  ai_ml: "AI / ML",
  data: "Data & databases",
  qa: "QA & testing",
  devops: "DevOps & cloud",
  security: "Security",
  design: "UI/UX design",
  general: "General software",
};

export const LEVEL_LABELS: Record<Level, string> = {
  intern: "Internship",
  entry: "Entry level",
  junior: "Junior",
  mid: "Mid level",
  unspecified: "Level not stated",
  senior: "Senior",
  lead: "Lead / staff",
};

export const ELIGIBILITY_INFO: Record<Eligibility, { label: string; help: string; tone: "good" | "ok" | "check" | "local" }> = {
  worldwide: { label: "Open worldwide", help: "The posting says anyone, anywhere can apply.", tone: "good" },
  pakistan: { label: "Lists Pakistan", help: "Pakistan is named in the countries this company hires from.", tone: "good" },
  asia: { label: "Open to Asia", help: "Open to Asia or APAC. Pakistan usually counts, but check the posting.", tone: "ok" },
  maybe: {
    label: "Check location",
    help: "The location is unclear (for example EMEA or just “Remote”). Read the posting before applying.",
    tone: "check",
  },
  pakistan_only: {
    label: "Pakistan only",
    help: "Only Pakistan residents can apply. Often a local company or agency.",
    tone: "local",
  },
};

export const SOURCE_LABELS: Record<string, string> = {
  himalayas: "Himalayas",
  remotive: "Remotive",
  remoteok: "Remote OK",
  jobicy: "Jobicy",
  weworkremotely: "We Work Remotely",
  arbeitnow: "Arbeitnow",
  jsearch: "Google for Jobs",
  sample: "Sample board",
};

export function sourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? source;
}

/** "just now", "5 h ago", "3 d ago". Always paired with the exact date in a tooltip. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const diff = Math.max(0, now.getTime() - new Date(iso).getTime());
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} d ago`;
  return `${Math.floor(days / 30)} mo ago`;
}

/** Exact date and time in Pakistan time, e.g. "13 Dec 2026, 4:05 pm PKT". */
export function exactDate(iso: string): string {
  const formatted = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Karachi",
  }).format(new Date(iso));
  return `${formatted} PKT`;
}

export function isFresh(iso: string, now: Date = new Date()): boolean {
  return now.getTime() - new Date(iso).getTime() < 24 * 3_600_000;
}

export function formatSalary(
  min: number | null,
  max: number | null,
  currency: string | null,
  period: string | null,
): string | null {
  if (!min && !max) return null;
  const cur = currency || "USD";
  const fmt = (n: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: cur, maximumFractionDigits: 0, notation: n >= 10000 ? "compact" : "standard" }).format(n);
  const range = min && max && min !== max ? `${fmt(min)}–${fmt(max)}` : fmt((min || max) as number);
  const per = period ? { annual: "year", yearly: "year", monthly: "month", hourly: "hour", year: "year", month: "month", hour: "hour" }[period.toLowerCase()] : null;
  return per ? `${range} a ${per}` : range;
}

export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "?"
  );
}

/** Only http(s) links from third-party data are rendered; anything else (e.g. `javascript:`) is dropped. */
export function safeUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}
