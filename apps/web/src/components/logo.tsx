/** JobPilot mark: a route line climbing from Pakistan's time zone to the rest of the world. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" className="fill-green" />
        <path
          d="M8 23c4.5 0 6-3.5 8-7.5S20.5 9 25 9"
          fill="none"
          stroke="white"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="8" cy="23" r="2.6" fill="white" />
        <path d="M21.5 6.8 25.6 9l-2.2 4.1" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="font-display text-[19px] font-semibold tracking-[-0.01em]">JobPilot</span>
    </span>
  );
}
