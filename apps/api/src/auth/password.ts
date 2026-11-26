import { hash, verify } from "@node-rs/argon2";

// argon2id with the library's defaults (the OWASP-recommended variant).
export function hashPassword(password: string): Promise<string> {
  return hash(password);
}

export function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  return verify(passwordHash, password);
}

// Used when the email is unknown, so a failed login takes as long as a wrong password and the
// response time does not reveal which emails have accounts.
let dummyHash: Promise<string> | undefined;
export function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword("readback-dummy-password");
  return dummyHash;
}
