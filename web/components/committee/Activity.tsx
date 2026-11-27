"use client";

import { useEffect, useRef, useState } from "react";
import { parseEventLogs, type Address, type Hash } from "viem";
import { usePublicClient } from "wagmi";
import { Panel } from "@/components/ui";
import { committeeAbi, deployment, TOKEN_SYMBOL, txUrl } from "@/lib/contracts";
import { money, short } from "@/lib/format";

type Item = {
  key: string;
  kind: string;
  block: bigint;
  hash: Hash;
  round?: number;
  who?: Address;
  amount?: bigint;
  fresh?: boolean;
};

// Reads go through PublicNode (see app/providers.tsx), which accepts 2000-block log ranges. The official Fuji RPC
// (fallback only) caps ranges at 100 blocks, so logs fail for a poll if PublicNode is down; the next poll retries.
// First load looks back at most CHUNK * MAX_CHUNKS blocks, then polls only new blocks.
const CHUNK = 2000n;
const MAX_CHUNKS = 40n;
const PARALLEL = 4;
const SHOWN = new Set(["Joined", "Started", "Contributed", "Slashed", "PayoutSent", "PayoutForfeited", "ReserveUsed", "Completed"]);

export function Activity({ address, me }: { address: Address; me?: Address }) {
  const client = usePublicClient();
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState(false);
  const [alert, setAlert] = useState<Item | null>(null);
  const lastBlock = useRef<bigint | null>(null);

  useEffect(() => {
    if (!client) return;
    let stop = false;

    async function poll() {
      try {
        const latest = await client!.getBlockNumber();
        const first = lastBlock.current === null;
        let from = first
          ? BigInt(deployment?.startBlock ?? 0)
          : lastBlock.current! + 1n;
        if (first && latest - from > CHUNK * MAX_CHUNKS) from = latest - CHUNK * MAX_CHUNKS;
        if (from > latest) return;

        const ranges: [bigint, bigint][] = [];
        for (let s = from; s <= latest; s += CHUNK) ranges.push([s, s + CHUNK - 1n > latest ? latest : s + CHUNK - 1n]);
        const logs = [];
        for (let i = 0; i < ranges.length; i += PARALLEL) {
          const batch = await Promise.all(
            ranges.slice(i, i + PARALLEL).map(([fromBlock, toBlock]) => client!.getLogs({ address, fromBlock, toBlock })),
          );
          logs.push(...batch.flat());
        }
        if (stop) return;
        lastBlock.current = latest;

        const parsed = parseEventLogs({ abi: committeeAbi, logs });
        const fresh: Item[] = parsed
          .filter((l) => SHOWN.has(l.eventName as string))
          .map((l) => {
            const a = l.args as Record<string, unknown>;
            return {
              key: `${l.transactionHash}-${l.logIndex}`,
              kind: l.eventName as string,
              block: l.blockNumber!,
              hash: l.transactionHash!,
              round: a.round !== undefined ? Number(a.round) : undefined,
              who: (a.member ?? a.recipient) as Address | undefined,
              amount: (a.amount ?? a.reserveSharedPerMember) as bigint | undefined,
              fresh: !first,
            };
          });
        if (fresh.length) {
          setItems((old) => {
            const seen = new Set(old.map((o) => o.key));
            return [...fresh.filter((f) => !seen.has(f.key)).reverse(), ...old];
          });
          // The demo moment: a live slash (not one loaded from history) takes over the screen
          const slash = fresh.find((f) => f.kind === "Slashed" && f.fresh);
          if (slash) setAlert(slash);
        }
        setError(false);
      } catch {
        if (!stop) setError(true);
      }
    }

    poll();
    const t = setInterval(poll, 5000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [client, address]);

  useEffect(() => {
    if (!alert) return;
    const t = setTimeout(() => setAlert(null), 6000);
    return () => clearTimeout(t);
  }, [alert]);

  const name = (a?: Address) => (a && me && a.toLowerCase() === me.toLowerCase() ? "You" : short(a));

  return (
    <>
      {alert && <SlashAlert item={alert} name={name(alert.who)} onClose={() => setAlert(null)} />}
      <Panel title="Activity" aside={error ? <span className="text-sm text-slash">Can’t reach network, retrying</span> : undefined}>
        {items.length === 0 ? (
          <p className="text-muted">Nothing has happened yet. Joins, payments and payouts appear here as they land.</p>
        ) : (
          <ol className="-mx-4 divide-y divide-line sm:-mx-5">
            {items.map((it) => (
              <Row key={it.key} it={it} name={name} />
            ))}
          </ol>
        )}
      </Panel>
    </>
  );
}

function Row({ it, name }: { it: Item; name: (a?: Address) => string }) {
  const r = it.round !== undefined ? `round ${it.round + 1}` : "";
  const amt = it.amount !== undefined ? `${money(it.amount)} ${TOKEN_SYMBOL}` : "";
  let text: React.ReactNode;
  let tone = "";
  switch (it.kind) {
    case "Joined":
      text = <>{name(it.who)} joined</>;
      break;
    case "Started":
      text = <>All seats filled. Round 1 started</>;
      tone = "font-semibold";
      break;
    case "Contributed":
      text = <>{name(it.who)} paid {amt} for {r}</>;
      break;
    case "Slashed":
      text = (
        <>
          <strong>{name(it.who)} missed {r}.</strong> {amt} taken from their deposit
        </>
      );
      tone = `bg-slash-soft text-slash ${it.fresh ? "slash-row-new" : ""}`;
      break;
    case "PayoutSent":
      text = (
        <>
          <strong>{name(it.who)}</strong> received the pot of <strong>{amt}</strong> for {r}
        </>
      );
      tone = "bg-turn-soft/70";
      break;
    case "PayoutForfeited":
      text = <>{name(it.who)} lost their {r} payout of {amt}. It goes to the reserve for honest members</>;
      tone = "text-slash";
      break;
    case "ReserveUsed":
      text = <>Reserve topped up the {r} pot with {amt}</>;
      break;
    case "Completed":
      text = <>Committee finished. Honest members got their deposit back plus {amt} each from the reserve</>;
      tone = "font-semibold";
      break;
  }
  const url = txUrl(it.hash);
  return (
    <li className={`flex items-start justify-between gap-3 px-4 py-3 text-sm sm:px-5 ${tone}`}>
      <span className="leading-relaxed">{text}</span>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" className="shrink-0 text-xs text-muted underline underline-offset-2 hover:text-ink">
          tx
        </a>
      ) : (
        <span className="shrink-0 text-xs text-muted tabular-nums">#{it.block.toString()}</span>
      )}
    </li>
  );
}

function SlashAlert({ item, name, onClose }: { item: Item; name: string; onClose: () => void }) {
  const url = txUrl(item.hash);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 sm:pt-6" role="alert">
      <div className="slash-alert pointer-events-auto w-full max-w-xl rounded-xl bg-slash px-5 py-5 text-white shadow-[0_20px_50px_-12px_rgba(196,48,43,0.6)] sm:px-7 sm:py-6">
        <p className="font-display text-3xl font-bold leading-tight sm:text-4xl">Slashed.</p>
        <p className="mt-2 text-lg leading-snug">
          {name} didn’t pay round {(item.round ?? 0) + 1}. The contract took{" "}
          <strong className="tabular-nums">
            {money(item.amount)} {TOKEN_SYMBOL}
          </strong>{" "}
          from their deposit, so the pot stays full.
        </p>
        <div className="mt-3 flex items-center gap-4 text-sm text-white/85">
          <span>Missed payment saved to their record.</span>
          {url && (
            <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
              See transaction
            </a>
          )}
          <button onClick={onClose} className="ml-auto underline underline-offset-2">
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
