import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Encrypts provider secrets at rest with AES-256-GCM. GCM also authenticates the data, so a
// changed ciphertext or a wrong key fails loudly instead of returning garbage.
// Stored format: "v1:<iv>:<auth tag>:<ciphertext>", each part base64url.

const VERSION = "v1";
const IV_BYTES = 12; // the size GCM is designed for

export function parseEncKey(hex: string): Buffer {
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error("SECRET_ENC_KEY must be 64 hex characters");
  return Buffer.from(hex, "hex");
}

export function encryptSecret(plaintext: string, key: Buffer): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const parts = [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString("base64url"));
  return [VERSION, ...parts].join(":");
}

export function decryptSecret(box: string, key: Buffer): string {
  const [version, iv, tag, ciphertext] = box.split(":");
  if (version !== VERSION || !iv || !tag || ciphertext === undefined) {
    throw new Error("Not an encrypted secret");
  }
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(ciphertext, "base64url")),
    decipher.final(), // throws if the data or the key is wrong
  ]);
  return plaintext.toString("utf8");
}

// A new provider secret: 32 random bytes, hex so it is safe in any header.
export function generateSecret(): string {
  return randomBytes(32).toString("hex");
}
