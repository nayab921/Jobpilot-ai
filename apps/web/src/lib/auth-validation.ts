/** Input rules for the auth forms. Checked on the server; the browser only mirrors them for quick feedback. */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const PASSWORD_MIN = 8;
// bcrypt (used by Supabase Auth) ignores everything after 72 bytes.
export const PASSWORD_MAX = 72;

export function normalizeEmail(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

export function emailError(email: string): string | null {
  if (!email) return "Enter your e-mail address.";
  if (email.length > 254 || !EMAIL.test(email)) return "Enter a valid e-mail address, like name@example.com.";
  return null;
}

export function passwordError(password: string, email = ""): string | null {
  if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (new TextEncoder().encode(password).length > PASSWORD_MAX) return `Use at most ${PASSWORD_MAX} characters.`;
  if (!/[a-z]/i.test(password) || !/\d/.test(password)) return "Use at least one letter and one number.";
  const local = email.split("@")[0];
  if (local && local.length >= 4 && password.toLowerCase().includes(local.toLowerCase())) {
    return "Don't use your e-mail name in your password.";
  }
  if (/^(.)\1+$/.test(password) || /^(?:12345678|password1|qwerty12)/i.test(password)) {
    return "That password is too easy to guess.";
  }
  return null;
}

/** Strength from 0 to 4, for the meter under the password field. */
export function passwordStrength(password: string): number {
  let score = 0;
  if (password.length >= PASSWORD_MIN) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password) && /[^a-z0-9]/i.test(password)) score++;
  return score;
}

/**
 * Only same-site paths are allowed after sign-in, so a crafted link can't send users to another site
 * (open-redirect protection). "//evil.com" and "/\evil.com" are rejected.
 */
export function safeNextPath(value: string | null | undefined, fallback = "/"): string {
  if (!value || typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\r\n]/.test(value) || value.length > 200) return fallback;
  return value;
}
