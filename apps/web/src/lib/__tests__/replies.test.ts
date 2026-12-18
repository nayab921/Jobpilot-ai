import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { classifyReply, companyKeys, gmailQuery, isNoise, mailMatchesCompany, stageAfterReply } from "@/lib/replies";

describe("matching company replies", () => {
  it("finds the words that name a company", () => {
    expect(companyKeys("Acme Labs Inc.")).toEqual(["acme"]);
    expect(companyKeys("Globex Corporation (fictional)")).toEqual(["globex"]);
  });
  it("matches by sender, or by subject naming the company", () => {
    expect(mailMatchesCompany({ from: "Sara <sara@acme.io>", subject: "Your application" }, "Acme Labs")).toBe(true);
    expect(mailMatchesCompany({ from: "Acme Hiring <jobs@greenhouse.io>", subject: "Thanks" }, "Acme")).toBe(true);
    expect(mailMatchesCompany({ from: "hr@other.com", subject: "Update on your Acme application" }, "Acme")).toBe(true);
    expect(mailMatchesCompany({ from: "hr@other.com", subject: "Hello" }, "Acme")).toBe(false);
  });
  it("ignores job boards and alerts that mention the company", () => {
    expect(isNoise("LinkedIn <jobs-noreply@linkedin.com>")).toBe(true);
    expect(mailMatchesCompany({ from: "LinkedIn <jobs-noreply@linkedin.com>", subject: "Acme is hiring" }, "Acme")).toBe(false);
  });
  it("builds a Gmail search from the apply date", () => {
    expect(gmailQuery("Acme Labs", new Date("2026-12-01T00:00:00Z"))).toBe('"acme" after:1796083200 -from:me -category:promotions -category:social');
  });
});

describe("reading a reply", () => {
  it("tells interviews, rejections and offers apart", () => {
    expect(classifyReply("Next steps", "We'd love to schedule a time for an interview")).toBe("interview");
    expect(classifyReply("Your application", "Unfortunately we have decided to move forward with other candidates")).toBe("rejection");
    expect(classifyReply("Interview outcome", "Unfortunately we won't be progressing")).toBe("rejection");
    expect(classifyReply("Great news", "We are pleased to offer you the role")).toBe("offer");
    expect(classifyReply("Thanks for applying", "We received your application")).toBe("reply");
  });
  it("moves the application forward, never backwards", () => {
    expect(stageAfterReply("applied", "interview")).toBe("interview");
    expect(stageAfterReply("interview", "interview")).toBeNull();
    expect(stageAfterReply("interview", "rejection")).toBe("rejected");
    expect(stageAfterReply("applied", "offer")).toBe("offer");
    expect(stageAfterReply("offer", "rejection")).toBeNull();
    expect(stageAfterReply("applied", "reply")).toBeNull();
  });
});

describe("stored Gmail token", () => {
  it("round-trips through encryption and can't be read with another key", async () => {
    process.env.GMAIL_TOKEN_KEY = "test-key-1";
    const { decryptToken, encryptToken, authUrl } = await import("@/lib/gmail");
    const stored = encryptToken("1//refresh-token");
    expect(stored).not.toContain("refresh");
    expect(decryptToken(stored)).toBe("1//refresh-token");
    process.env.GMAIL_TOKEN_KEY = "other-key";
    expect(() => decryptToken(stored)).toThrow();
    process.env.GOOGLE_CLIENT_ID = "cid";
    const url = new URL(authUrl("st", "https://x.dev/api/gmail/callback"));
    expect(url.searchParams.get("scope")).toBe("https://www.googleapis.com/auth/gmail.readonly");
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("state")).toBe("st");
  });
});
