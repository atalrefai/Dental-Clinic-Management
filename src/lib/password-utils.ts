/** Generate a cryptographically random password (works in Node and modern browsers). */
export function generateRandomPassword(length = 14): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const symbols = "@#$%&*!";
  const all = upper + lower + digits + symbols;
  const chars = [
    upper[randomIndex(upper.length)],
    lower[randomIndex(lower.length)],
    digits[randomIndex(digits.length)],
    symbols[randomIndex(symbols.length)],
  ];
  for (let i = chars.length; i < length; i++) {
    chars.push(all[randomIndex(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function randomIndex(max: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % max;
}

const WEAK_PASSWORDS = new Set([
  "password", "admin123", "123456", "12345678", "123456789", "qwerty",
  "aaaaaa", "111111", "123@pass", "admin@123", "password1", "welcome1",
]);

/** Returns an error message when the password fails policy, otherwise null. */
export function validatePasswordPolicy(password: string): string | null {
  if (password.length < 10) return "Password must be at least 10 characters";
  if (!/[A-Z]/.test(password)) return "Password must include an uppercase letter";
  if (!/[a-z]/.test(password)) return "Password must include a lowercase letter";
  if (!/[0-9]/.test(password)) return "Password must include a number";
  if (!/[^A-Za-z0-9]/.test(password)) return "Password must include a special character";
  if (WEAK_PASSWORDS.has(password.toLowerCase())) return "Password is too common";
  return null;
}

export function assertPasswordPolicy(password: string): void {
  const err = validatePasswordPolicy(password);
  if (err) throw new Error(err);
}
