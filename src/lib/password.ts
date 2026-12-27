import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);

export function validPassword(value: string) {
  return value.length >= 1 && value.length <= 128;
}

export async function hashPassword(value: string) {
  if (!validPassword(value)) throw new Error("Şifre boş olamaz ve en fazla 128 karakter olabilir.");
  const salt = randomBytes(16);
  const hash = await derive(value, salt, 64) as Buffer;
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function verifyPassword(value: string, encoded: string) {
  if (value.length > 128) return false;
  const [scheme, salt, hash, extra] = encoded.split(":");
  if (scheme !== "scrypt" || extra || !/^[a-f0-9]{32}$/.test(salt || "") || !/^[a-f0-9]{128}$/.test(hash || "")) return false;
  const actual = await derive(value, Buffer.from(salt, "hex"), 64) as Buffer;
  return timingSafeEqual(actual, Buffer.from(hash, "hex"));
}
