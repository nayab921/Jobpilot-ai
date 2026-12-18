import Link from "next/link";

import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(440px,520px)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-green p-12 text-white lg:flex dark:bg-green-wash">
        <Link href="/login" aria-label="JobPilot" className="[&_span]:text-white [&_rect]:fill-white/15">
          <Logo />
        </Link>
        <div className="max-w-[520px]">
          <p className="font-display text-[40px] leading-[1.05] font-semibold tracking-[-0.02em]">
            Remote software jobs you can actually apply to.
          </p>
          <p className="mt-5 max-w-[42ch] text-[15px] leading-relaxed text-white/80">
            Collected twice a day from public job boards and Google for Jobs, checked for location limits, and
            sorted for your skills.
          </p>
        </div>
        <p className="text-[13px] text-white/85">Free and private. Your saved jobs and profile are visible only to you.</p>
        {/* A quiet route line, echoing the logo. */}
        <svg aria-hidden="true" className="pointer-events-none absolute -right-24 bottom-24 w-[520px] opacity-20" viewBox="0 0 520 300">
          <path d="M10 280C150 280 190 160 260 120S420 20 510 20" fill="none" stroke="white" strokeWidth="3" strokeDasharray="2 12" strokeLinecap="round" />
        </svg>
      </aside>
      <main className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/login" className="lg:invisible" aria-label="JobPilot">
            <Logo />
          </Link>
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">{children}</div>
      </main>
    </div>
  );
}
