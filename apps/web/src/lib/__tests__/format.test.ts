import { describe, expect, it } from "vitest";

import { exactDate, formatSalary, initials, safeUrl, timeAgo } from "@/lib/format";
import { googleJobsUrl, linkedInSearchUrl } from "@/lib/search-links";

describe("safeUrl", () => {
  it("allows only http and https", () => {
    expect(safeUrl("https://example.com/a")).toBe("https://example.com/a");
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("data:text/html,hi")).toBeNull();
    expect(safeUrl("not a url")).toBeNull();
    expect(safeUrl(null)).toBeNull();
  });
});

describe("dates", () => {
  const now = new Date("2026-12-13T12:00:00Z");
  it("timeAgo", () => {
    expect(timeAgo("2026-12-13T11:59:50Z", now)).toBe("just now");
    expect(timeAgo("2026-12-13T09:00:00Z", now)).toBe("3 h ago");
    expect(timeAgo("2026-12-10T12:00:00Z", now)).toBe("3 d ago");
  });
  it("exactDate uses Pakistan time", () => {
    expect(exactDate("2026-12-13T12:00:00Z")).toContain("5:00 pm PKT");
  });
});

describe("formatSalary", () => {
  it("formats ranges and periods", () => {
    expect(formatSalary(30000, 45000, "USD", "annual")).toBe("$30K–$45K a year");
    expect(formatSalary(null, null, null, null)).toBeNull();
  });
});

describe("initials", () => {
  it("takes the first letters", () => expect(initials("Acme Labs Inc")).toBe("AL"));
});

describe("search links", () => {
  it("builds a remote, worldwide LinkedIn search", () => {
    const url = new URL(linkedInSearchUrl({ keywords: "frontend developer", levels: ["entry", "intern"], postedWithin: "day" }));
    expect(url.hostname).toBe("www.linkedin.com");
    expect(url.searchParams.get("f_WT")).toBe("2");
    expect(url.searchParams.get("geoId")).toBe("92000000");
    expect(url.searchParams.get("f_TPR")).toBe("r86400");
    expect(url.searchParams.get("f_E")).toBe("1,2");
  });
  it("builds a Google Jobs search", () => {
    expect(googleJobsUrl("react developer")).toContain("ibp=htl%3Bjobs");
  });
});
