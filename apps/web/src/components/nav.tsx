"use client";

import clsx from "clsx";
import { Bookmark, BriefcaseBusiness, Rocket, EyeOff, FileText, KanbanSquare, Link2, MessageSquareText, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const ITEMS = [
  { href: "/autopilot", label: "Autopilot", icon: Rocket, view: null, group: "Find" },
  { href: "/", label: "New jobs", icon: BriefcaseBusiness, view: "new", group: "Find" },
  { href: "/?view=saved", label: "Saved", icon: Bookmark, view: "saved", group: "Find" },
  { href: "/?view=hidden", label: "Hidden", icon: EyeOff, view: "hidden", group: "Find" },
  { href: "/search-links", label: "LinkedIn & Google", icon: Link2, view: null, group: "Find" },
  { href: "/tracker", label: "Applications", icon: KanbanSquare, view: null, group: "Apply" },
  { href: "/cv", label: "Master CV", icon: FileText, view: null, group: "Apply" },
  { href: "/interview", label: "Interview prep", icon: MessageSquareText, view: null, group: "Apply" },
  { href: "/profile", label: "Profile & skills", icon: UserRound, view: null, group: "Account" },
] as const;

export function Nav({ followUps = 0 }: { followUps?: number }) {
  const pathname = usePathname();
  const view = useSearchParams().get("view") ?? "new";

  return (
    <nav aria-label="Main" className="flex flex-col gap-6">
      <ul className="relative flex gap-1 overflow-x-auto lg:flex-col">
        {ITEMS.map(({ href, label, icon: Icon, view: itemView, group }, i) => {
          const active = itemView ? pathname === "/" && view === itemView : pathname === href || pathname.startsWith(`${href}/`);
          const due = href === "/tracker" ? followUps : 0;
          return (
            <li key={href} className="contents">
              {i === 0 || ITEMS[i - 1].group !== group ? (
                <span className={clsx("hidden px-3 pb-1 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase lg:block", i ? "pt-4" : "")}>
                  {group}
                </span>
              ) : null}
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

    </nav>
  );
}
