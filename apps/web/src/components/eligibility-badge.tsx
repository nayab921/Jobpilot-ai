import clsx from "clsx";

import { ELIGIBILITY_INFO } from "@/lib/format";
import type { Eligibility } from "@/lib/types";

const TONE: Record<string, string> = {
  good: "bg-green-wash text-green-strong",
  ok: "bg-sky-wash text-sky",
  check: "bg-amber-wash text-amber",
  local: "bg-sunken text-muted",
};

const DOT: Record<string, string> = {
  good: "bg-green",
  ok: "bg-sky",
  check: "bg-amber",
  local: "bg-muted",
};

export function EligibilityBadge({ value, size = "sm" }: { value: Eligibility; size?: "sm" | "md" }) {
  const info = ELIGIBILITY_INFO[value];
  return (
    <span
      title={info.help}
      className={clsx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium",
        TONE[info.tone],
        size === "sm" ? "px-2 py-0.5 text-[12px]" : "px-2.5 py-1 text-[13px]",
      )}
    >
      <span className={clsx("h-1.5 w-1.5 rounded-full", DOT[info.tone])} aria-hidden="true" />
      {info.label}
    </span>
  );
}

export const ELIGIBILITY_BAR_COLOR: Record<Eligibility, string> = {
  worldwide: "bg-green",
  pakistan: "bg-green-strong",
  asia: "bg-sky",
  maybe: "bg-amber",
  pakistan_only: "bg-line-strong",
};
