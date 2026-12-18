import type { Metadata } from "next";

import { LinksBuilder } from "./links-builder";

export const metadata: Metadata = { title: "LinkedIn & Google" };

export default function SearchLinksPage() {
  return (
    <div className="max-w-[880px] px-5 py-8 sm:px-8">
      <h1 className="font-display text-[24px] leading-[1.15] font-semibold tracking-[-0.015em] sm:text-[27px]">
        Search LinkedIn and Google Jobs yourself
      </h1>
      <p className="mt-3 max-w-[66ch] text-[14.5px] text-ink-soft">
        LinkedIn doesn&apos;t allow bots or automated collection, so JobPilot never signs in to it or copies its
        pages. Instead, these links open LinkedIn&apos;s own search with remote, worldwide and newest-first filters
        already set. LinkedIn postings that Google indexes also reach your main list through Google for Jobs.
      </p>
      <div className="mt-8">
        <LinksBuilder />
      </div>
    </div>
  );
}
