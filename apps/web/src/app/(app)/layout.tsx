import { LogOut } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { signOut } from "@/app/actions";
import { Logo } from "@/components/logo";
import { MobileNav, Nav } from "@/components/nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { isDemoMode } from "@/lib/config";
import { getApplications, getCurrentEmail } from "@/lib/data";
import { followUpDue, todayPk } from "@/lib/tracker";

async function followUpCount() {
  const { apps } = await getApplications();
  const today = todayPk();
  return apps.filter((a) => followUpDue(a, today)).length;
}

/** The sidebar, with the number of follow-ups due next to "Applications". */
async function NavWithCounts() {
  return <Nav followUps={await followUpCount()} />;
}

/** The phone tab bar and its "More" sheet, which also holds the account and sign-out. */
async function MobileNavWithCounts({ demo }: { demo: boolean }) {
  const footer = demo ? (
    <p className="text-[12.5px] leading-snug text-muted">Demo mode: no sign-in, data from a local file.</p>
  ) : (
    <Account />
  );
  return <MobileNav followUps={await followUpCount()} footer={footer} />;
}

async function Account() {
  const email = await getCurrentEmail();
  if (!email) return null;
  return (
    <form action={signOut} className="flex items-center gap-2">
      <span className="min-w-0 flex-1 truncate text-[12.5px] text-muted" title={email}>
        {email}
      </span>
      <button
        type="submit"
        aria-label="Sign out"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink"
      >
        <LogOut size={16} />
      </button>
    </form>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  const demo = isDemoMode();
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-ink px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to main content
      </a>
      <aside className="sticky top-0 z-30 flex shrink-0 flex-col gap-5 border-b border-line bg-surface/95 px-4 py-3 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur lg:bg-surface lg:pt-6 lg:backdrop-blur-none lg:h-dvh lg:w-[248px] lg:border-r lg:border-b-0 lg:py-6">
        <div className="flex items-center justify-between px-1 lg:px-2">
          <Link href="/" aria-label="JobPilot home">
            <Logo />
          </Link>
          <div className="lg:hidden">
            <ThemeToggle />
          </div>
        </div>
        <Suspense fallback={null}>
          <NavWithCounts />
        </Suspense>
        <div className="mt-auto hidden flex-col gap-3 border-t border-line px-1 pt-4 lg:flex">
          {demo ? (
            <p className="text-[12.5px] leading-snug text-muted">
              Demo mode: no sign-in, data from a local file. Connect Supabase to go live.
            </p>
          ) : (
            <Suspense fallback={<div className="h-9" />}>
              <Account />
            </Suspense>
          )}
          <ThemeToggle />
        </div>
      </aside>
      <main id="main" tabIndex={-1} className="min-w-0 flex-1 pb-[calc(64px+env(safe-area-inset-bottom))] focus:outline-none lg:pb-0 print:pb-0">
        {children}
      </main>
      <Suspense fallback={null}>
        <MobileNavWithCounts demo={demo} />
      </Suspense>
    </div>
  );
}
