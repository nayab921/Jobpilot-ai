import { initials, safeUrl } from "@/lib/format";

export function CompanyLogo({ name, src, size = 40 }: { name: string; src: string | null; size?: number }) {
  const url = safeUrl(src);
  const style = { width: size, height: size };
  if (url && url.startsWith("https://")) {
    return (
      // Logos come from many job boards' CDNs, so a plain <img> (no Next image proxy) keeps config simple.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        referrerPolicy="no-referrer"
        style={style}
        className="shrink-0 rounded-lg border border-line bg-white object-contain p-1"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={style}
      className="inline-flex shrink-0 items-center justify-center rounded-lg bg-sunken font-display text-[14px] font-semibold text-ink-soft"
    >
      {initials(name)}
    </span>
  );
}
