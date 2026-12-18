"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";

/** A4 width in CSS pixels (210mm at 96dpi). */
const A4_W = 793.7;
const A4_H = 1122.5;

/**
 * Shows an A4 CV scaled to fit the space it has, up to `max`.
 * On a phone it shrinks to the screen width instead of spilling off the side.
 * `print` marks the inner page as the one to print at full size.
 */
export function CvFrame({ max, print = false, children }: { max: number; print?: boolean; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(max);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(max, el.clientWidth / A4_W));
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, [max]);

  return (
    <div ref={box} className="w-full print:w-auto" style={{ maxWidth: A4_W * max }}>
      <div
        className="overflow-hidden rounded-md shadow-[0_1px_2px_rgba(0,0,0,.08),0_8px_28px_rgba(19,32,27,.10)] print:h-auto! print:w-auto! print:overflow-visible print:shadow-none"
        style={{ width: A4_W * scale, height: A4_H * scale }}
      >
        <div className={clsx(print && "cv-print", "origin-top-left")} style={{ transform: `scale(${scale})` }}>
          {children}
        </div>
      </div>
    </div>
  );
}
