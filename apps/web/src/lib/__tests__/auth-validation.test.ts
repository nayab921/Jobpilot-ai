import { describe, expect, it } from "vitest";

import { emailError, normalizeEmail, passwordError, passwordStrength, safeNextPath } from "@/lib/auth-validation";

describe("email", () => {
  it("normalizes and validates", () => {
    expect(normalizeEmail("  Nayab@Example.COM ")).toBe("nayab@example.com");
    expect(emailError("nayab@example.com")).toBeNull();
    expect(emailError("")).not.toBeNull();
    expect(emailError("nayab@")).not.toBeNull();
    expect(emailError(`${"a".repeat(250)}@x.com`)).not.toBeNull();
  });
});

describe("password rules", () => {
  it("accepts a reasonable password", () => {
    expect(passwordError("GreenTea42", "nayab@example.com")).toBeNull();
  });
  it.each([
    ["short1", "too short"],
    ["onlyletters", "no number"],
    ["12345678901", "no letter"],
    ["password1", "common"],
    ["nayabzahra1", "contains e-mail name"],
  ])("rejects %s (%s)", (pw) => {
    expect(passwordError(pw, "nayabzahra@example.com")).not.toBeNull();
  });
  it("rejects passwords longer than bcrypt's 72 bytes", () => {
    expect(passwordError(`a1${"x".repeat(80)}`)).not.toBeNull();
  });
  it("scores strength", () => {
    expect(passwordStrength("")).toBe(0);
    expect(passwordStrength("Tr0ub4dor&3xtra")).toBe(4);
  });
});

describe("safeNextPath (open-redirect protection)", () => {
  it.each([
    ["/", "/"],
    ["/reset-password", "/reset-password"],
    ["/?view=saved", "/?view=saved"],
    ["https://evil.com", "/"],
    ["//evil.com", "/"],
    ["/\\evil.com", "/"],
    ["javascript:alert(1)", "/"],
    ["/ok\r\nSet-Cookie: x", "/"],
    [null, "/"],
  ])("%s -> %s", (input, expected) => {
    expect(safeNextPath(input as string | null)).toBe(expected);
  });
});
