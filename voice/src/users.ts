// Demo phone-number -> wallet map, loaded from users.<NETWORK>.json or users.json
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getAddress, type Address } from "viem";
import { NETWORK } from "./chain.js";
// The Fuji demo users are imported so they are bundled when deployed to Vercel.
import usersJson from "../users.json" with { type: "json" };

const voiceDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export type User = { name: string; address: Address; phone: string };

/** Digits only, Pakistani local format (03xx...) turned into 923xx... */
export function normalizePhone(p: string): string {
  let d = String(p ?? "").replace(/\D/g, "");
  if (d.startsWith("0092")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = "92" + d.slice(1);
  if (d.length === 10 && d.startsWith("3")) d = "92" + d;
  return d;
}

function load(): User[] {
  // users.<NETWORK>.json (e.g. users.localhost.json) wins when it exists on disk; otherwise the bundled users.json
  const override = path.join(voiceDir, `users.${NETWORK}.json`);
  const file = NETWORK !== "fuji" && fs.existsSync(override) ? override : "users.json";
  const raw = (file === "users.json" ? usersJson : JSON.parse(fs.readFileSync(file, "utf8"))) as Record<
    string,
    { name: string; address: string } | string
  >;
  const out: User[] = [];
  for (const [phone, v] of Object.entries(raw)) {
    if (phone.startsWith("_") || typeof v !== "object") continue;
    out.push({ phone: normalizePhone(phone), name: v.name, address: getAddress(v.address) });
  }
  console.log(`Loaded ${out.length} demo users from ${path.basename(file)}`);
  return out;
}

const users = load();

export const findByPhone = (phone: string) => {
  const n = normalizePhone(phone);
  return n ? users.find((u) => u.phone === n) : undefined;
};

export const findByAddress = (addr: Address) =>
  users.find((u) => u.address.toLowerCase() === addr.toLowerCase());

export const nameOf = (addr: Address) =>
  users.find((u) => u.address.toLowerCase() === addr.toLowerCase())?.name ??
  `wallet ${addr.slice(0, 6)}…${addr.slice(-4)}`;
