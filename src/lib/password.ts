import { randomBytes } from "node:crypto";

/** Argon2id — parâmetros recomendados pela OWASP. */
export const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function tempPassword(len = 12) {
  const bytes = randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}
