import "server-only";
import { hash, verify } from "@node-rs/argon2";
import bcrypt from "bcryptjs";

export function hashPassword(password: string) {
  // @node-rs/argon2 uses the numeric Argon2id enum value 2 under isolatedModules.
  return hash(password, { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 });
}

export async function verifyPassword(password: string, digest: string) {
  if (digest.startsWith("$argon2id$")) return verify(digest, password);
  if (!/^\$2[aby]\$/.test(digest)) return false;
  return bcrypt.compare(password, digest);
}
