"use client";

import clsx from "clsx";
import { Bookmark, BriefcaseBusiness, EyeOff, FileText, KanbanSquare, Link2, MessageSquareText, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const ITEMS = [
  { href: "/", label: "New jobs", icon: BriefcaseBusiness, view: "new" },
  { href: "/?view=saved", label: "Saved", icon: Bookmark, view: "saved" },
  { href: "/?view=hidden", label: "Hidden", icon: EyeOff, view: "hidden" },
  { href: "/search-links", label: "LinkedIn & Google", icon: Link2, view: null },
  { href: "/profile", label: "Profile & skills", icon: UserRound, view: null },
  { href: "/tracker", label: "Applications", icon: KanbanSquare, view: null },
  { href: "/cv", label: "Master CV", icon: FileText, view: null },
] as const;

const LATER = [{ label: "Interview prep", icon: MessageSquareText, phase: "Phase 5" }] as const;

export function Nav({ followUps = 0 }: { followUps?: number }) {
  const pathname = usePathname();
  const view = useSearchParams().get("view") ?? "new";

  return (
    <nav aria-label="Main" className="flex flex-col gap-6">
      <ul className="relative flex gap-1 overflow-x-auto lg:flex-col">
        {ITEMS.map(({ href, label, icon: Icon, view: itemView }) => {
          const active = itemView ? pathname === "/" && view === itemView : pathname === href;
          const due = href === "/tracker" ? followUps : 0;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-[14px] font-medium",
                  active ? "bg-green-wash text-green-strong" : "text-ink-soft hover:bg-sunken hover:text-ink",
                )}
              >
                <Icon size={16} strokeWidth={2} aria-hidden="true" />
                <span className="flex-1">{label}</span>
                {due ? (
                  <span
                    className="rounded-full bg-amber-wash px-1.5 text-[11.5px] font-semibold tabular-nums text-amber"
                    title={`${due} follow-up${due === 1 ? "" : "s"} due`}
                  >
                    {due}
                    <span className="sr-only"> follow-ups due</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="hidden lg:block">
        <p className="px-3 pb-2 text-[12px] font-medium text-muted">Coming next</p>
        <ul className="flex flex-col gap-0.5">
          {LATER.map(({ label, icon: Icon, phase }) => (
            <li
              key={label}
              className="flex items-center gap-2.5 px-3 py-1.5 text-[13.5px] text-muted"
              title={`Arrives in ${phase}`}
            >
              <Icon size={15} aria-hidden="true" />
              <span className="flex-1">{label}</span>
              <span className="text-[11.5px]">{phase}</span>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
