import { randomInt } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

/** 10 unguessable characters (~58 bits): short enough for a tweet. */
export function reportId(): string {
  let id = "";
  for (let i = 0; i < 10; i++) id += ALPHABET[randomInt(ALPHABET.length)];
  return id;
}

export const REPORT_ID_PATTERN = /^[A-Za-z0-9]{10}$/;
