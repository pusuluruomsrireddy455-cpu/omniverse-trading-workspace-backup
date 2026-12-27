import crypto from "node:crypto";
import { join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import { appPath } from "./app-path.js";

const PASS_FILE = "pass";

export const savePassword = (password: string) => {
  if (!password || password.trim().length < 12) {
    throw new Error("Administrator password must be at least 12 characters long.");
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
  const storedValue = `scrypt$${salt}$${hash}`;

  mkdirSync(appPath, { recursive: true, mode: 0o700 });
  writeFileSync(join(appPath, PASS_FILE), storedValue, { mode: 0o600 });
};
