import { describe, expect, it } from "vitest";
import {
  decryptSecret,
  encryptSecret,
  generateSecret,
  parseEncKey,
} from "../../src/crypto/secret-box.js";

const key = parseEncKey("ab".repeat(32));
const otherKey = parseEncKey("cd".repeat(32));

describe("secret box", () => {
  it("round-trips a secret", () => {
    const box = encryptSecret("my-vapi-secret", key);
    expect(box).toMatch(/^v1:[\w-]+:[\w-]+:[\w-]+$/);
    expect(box).not.toContain("my-vapi-secret");
    expect(decryptSecret(box, key)).toBe("my-vapi-secret");
  });

  it("uses a fresh IV each time", () => {
    expect(encryptSecret("same", key)).not.toBe(encryptSecret("same", key));
  });

  it("fails with the wrong key", () => {
    expect(() => decryptSecret(encryptSecret("s", key), otherKey)).toThrow();
  });

  it("fails when the ciphertext was changed", () => {
    const [version, iv, tag, ciphertext] = encryptSecret("secret", key).split(":");
    const flipped = Buffer.from(ciphertext!, "base64url");
    flipped[0] = flipped[0]! ^ 1;
    const tampered = [version, iv, tag, flipped.toString("base64url")].join(":");
    expect(() => decryptSecret(tampered, key)).toThrow();
  });

  it("rejects values that are not a box", () => {
    expect(() => decryptSecret("plain-text", key)).toThrow(/Not an encrypted secret/);
  });

  it("only accepts a 32-byte hex key", () => {
    expect(() => parseEncKey("abc")).toThrow(/64 hex/);
    expect(parseEncKey("AB".repeat(32))).toHaveLength(32);
  });

  it("generates 32-byte hex secrets", () => {
    expect(generateSecret()).toMatch(/^[0-9a-f]{64}$/);
    expect(generateSecret()).not.toBe(generateSecret());
  });
});
