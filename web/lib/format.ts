import { formatUnits } from "viem";
import { TOKEN_DECIMALS } from "./contracts";

export function money(v: bigint | undefined) {
  if (v === undefined) return "–";
  const n = Number(formatUnits(v, TOKEN_DECIMALS));
  return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export function short(addr: string | undefined) {
  if (!addr) return "–";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function duration(seconds: number) {
  if (seconds <= 0) return "0s";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s.toString().padStart(2, "0")}s`;
  return `${s}s`;
}

/** Turn a viem/wallet error into one sentence a person can act on. */
export function errorText(e: unknown): string {
  const err = e as { shortMessage?: string; message?: string; details?: string; cause?: unknown };
  const raw = err?.shortMessage || err?.message || String(e);
  if (typeof console !== "undefined") console.error("[tx error]", e);
  if (/user rejected|denied/i.test(raw)) {
    // Wallets also use "rejected" for refusals the user never saw (e.g. a site or account not allowed),
    // so show the wallet's own words under the friendly line.
    const details = (err?.details || (err?.cause as { message?: string } | undefined)?.message || err?.message || "")
      .split("\n").find((l) => l.trim() && !/^(Request Arguments|Details|Version):?/i.test(l.trim())) ?? "";
    return `The wallet refused the request.${details ? ` Wallet said: ${details.trim().slice(0, 160)}` : ""}`;
  }
  if (/insufficient funds/i.test(raw)) return "Not enough AVAX for gas. Get test AVAX from the Fuji faucet.";
  if (/ERC20InsufficientBalance/i.test(raw)) return "Not enough mUSDT. Tap “Get 1,000 test mUSDT” first.";
  const reason = raw.match(/reverted with the following reason:\s*\n?(.+)/i)?.[1]
    ?? raw.match(/reverted:?\s*(.+)/i)?.[1];
  if (reason) return `The contract refused: ${reason.trim()}`;
  return raw.split("\n")[0];
}
