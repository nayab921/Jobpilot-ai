"use client";

import clsx from "clsx";
import {
  Bookmark,
  BriefcaseBusiness,
  EyeOff,
  FileText,
  KanbanSquare,
  Link2,
  Menu,
  MessageSquareText,
  Rocket,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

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

/** The four pages a phone user needs most; the rest live under "More". */
const TABS = [
  { href: "/", label: "Jobs", icon: BriefcaseBusiness },
  { href: "/autopilot", label: "Autopilot", icon: Rocket },
  { href: "/tracker", label: "Applied", icon: KanbanSquare },
  { href: "/cv", label: "CV", icon: FileText },
] as const;

function useActive() {
  const pathname = usePathname();
  const view = useSearchParams().get("view") ?? "new";
  return (href: string, itemView: string | null = null) =>
    itemView ? pathname === "/" && view === itemView : href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function DueBadge({ due }: { due: number }) {
  if (!due) return null;
  return (
    <span
      className="rounded-full bg-amber-wash px-1.5 text-[11.5px] font-semibold tabular-nums text-amber"
      title={`${due} follow-up${due === 1 ? "" : "s"} due`}
    >
      {due}
      <span className="sr-only"> follow-ups due</span>
    </span>
  );
}

/** The full grouped list: the desktop sidebar, and the "More" sheet on phones. */
function FullList({ followUps, onPick }: { followUps: number; onPick?: () => void }) {
  const isActive = useActive();
  return (
    <ul className="flex flex-col gap-1">
      {ITEMS.map(({ href, label, icon: Icon, view: itemView, group }, i) => {
        const active = isActive(href, itemView);
        return (
          <li key={href} className="contents">
            {i === 0 || ITEMS[i - 1].group !== group ? (
              <span className={clsx("px-3 pb-1 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase", i ? "pt-4" : "")}>
                {group}
              </span>
            ) : null}
            <Link
              href={href}
              onClick={onPick}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-[15px] font-medium lg:py-2 lg:text-[14px]",
                active ? "bg-green-wash text-green-strong" : "text-ink-soft hover:bg-sunken hover:text-ink",
              )}
            >
              <Icon size={16} strokeWidth={2} aria-hidden="true" />
              <span className="flex-1">{label}</span>
              <DueBadge due={href === "/tracker" ? followUps : 0} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function Nav({ followUps = 0 }: { followUps?: number }) {
  return (
    <nav aria-label="Main" className="hidden lg:block">
      <FullList followUps={followUps} />
    </nav>
  );
}

/** Phone navigation: a tab bar fixed to the bottom of the screen, and a sheet with everything else. */
export function MobileNav({ followUps = 0, footer }: { followUps?: number; footer?: React.ReactNode }) {
  const isActive = useActive();
  const [open, setOpen] = useState(false);
  const tabActive = (href: string) => (href === "/" ? isActive("/", "new") : isActive(href));
  const inTabs = TABS.some((t) => tabActive(t.href));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="lg:hidden print:hidden">
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        <ul className="mx-auto grid max-w-[560px] grid-cols-5">
          {TABS.map(({ href, label, icon: Icon }) => {
            const active = tabActive(href);
            const due = href === "/tracker" ? followUps : 0;
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={clsx(
                    "relative flex h-16 flex-col items-center justify-center gap-1 text-[11.5px] font-medium",
                    active ? "text-green-strong" : "text-muted hover:text-ink",
                  )}
                >
                  <span className={clsx("flex h-7 w-12 items-center justify-center rounded-full", active && "bg-green-wash")}>
                    <Icon size={19} strokeWidth={2} aria-hidden="true" />
                  </span>
                  {label}
                  {due ? (
                    <span className="absolute top-2 left-1/2 ml-2 min-w-4 rounded-full bg-amber px-1 text-center text-[10px] leading-4 font-semibold text-white">
                      {due}
                      <span className="sr-only"> follow-ups due</span>
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-expanded={open}
              aria-controls="more-menu"
              className={clsx(
                "flex h-16 w-full flex-col items-center justify-center gap-1 text-[11.5px] font-medium",
                !inTabs ? "text-green-strong" : "text-muted hover:text-ink",
              )}
            >
              <span className={clsx("flex h-7 w-12 items-center justify-center rounded-full", !inTabs && "bg-green-wash")}>
                <Menu size={19} strokeWidth={2} aria-hidden="true" />
              </span>
              More
            </button>
          </li>
        </ul>
      </nav>

      {open ? (
        <div className="fixed inset-0 z-50" id="more-menu" role="dialog" aria-modal="true" aria-label="All pages">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-line bg-surface px-4 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(0,0,0,.15)]">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="font-display text-[17px] font-semibold">Menu</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>
            <FullList followUps={followUps} onPick={() => setOpen(false)} />
            {footer ? <div className="mt-4 border-t border-line px-1 pt-4">{footer}</div> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
