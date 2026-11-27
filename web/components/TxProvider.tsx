"use client";

import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { Abi, Address, Hash } from "viem";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { txUrl } from "@/lib/contracts";
import { errorText } from "@/lib/format";

type Entry = { id: number; label: string; hash?: Hash; state: "pending" | "done" | "failed"; error?: string };

export type WriteReq = { address: Address; abi: Abi; functionName: string; args?: readonly unknown[] };
type Send = (label: string, req: WriteReq) => Promise<void>;

type Ctx = {
  busy: string | null;
  /** Runs one user action (may be several txs, e.g. approve + join). Returns true on success. */
  run: (action: string, steps: (send: Send) => Promise<void>) => Promise<boolean>;
};

const TxCtx = createContext<Ctx | null>(null);
export const useTx = () => {
  const c = useContext(TxCtx);
  if (!c) throw new Error("useTx outside TxProvider");
  return c;
};

let nextId = 1;

export function TxProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const { address } = useAccount();
  const client = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const queryClient = useQueryClient();

  const patch = (id: number, p: Partial<Entry>) =>
    setEntries((es) => es.map((e) => (e.id === id ? { ...e, ...p } : e)));

  const run = useCallback<Ctx["run"]>(
    async (action, steps) => {
      if (!client || !address) return false;
      setBusy(action);
      let current: number | null = null;
      const send: Send = async (label, req) => {
        const id = nextId++;
        current = id;
        setEntries((es) => [{ id, label, state: "pending" as const }, ...es].slice(0, 6));
        // Simulate first: gives the contract's own revert reason ("Round still running") instead of a vague gas error
        // "pending" = the next block with the current time; "latest" can be seconds old and wrongly say "Round still running"
        const { request } = await client.simulateContract({ ...req, account: address, blockTag: "pending" });
        const hash = await writeContractAsync(request as Parameters<typeof writeContractAsync>[0]);
        patch(id, { hash });
        const receipt = await client.waitForTransactionReceipt({ hash });
        if (receipt.status !== "success") throw new Error("Transaction reverted on chain.");
        patch(id, { state: "done" });
        setTimeout(() => setEntries((es) => es.filter((e) => e.id !== id)), 8000); // failures stay until dismissed
      };
      try {
        await steps(send);
        return true;
      } catch (e) {
        const msg = errorText(e);
        if (current !== null) patch(current, { state: "failed", error: msg });
        else setEntries((es) => [{ id: nextId++, label: action, state: "failed" as const, error: msg }, ...es]);
        return false;
      } finally {
        setBusy(null);
        await queryClient.invalidateQueries();
      }
    },
    [client, address, writeContractAsync, queryClient],
  );

  return (
    <TxCtx.Provider value={{ busy, run }}>
      {children}
      <TxLog entries={entries} onDismiss={(id) => setEntries((es) => es.filter((e) => e.id !== id))} />
    </TxCtx.Provider>
  );
}

function TxLog({ entries, onDismiss }: { entries: Entry[]; onDismiss: (id: number) => void }) {
  if (!entries.length) return null;
  return (
    // Bottom-left on desktop so it never covers the action panel on the right
    <div className="pointer-events-none fixed bottom-3 left-3 right-3 z-40 flex flex-col gap-2 sm:right-auto sm:w-96 [&>*]:pointer-events-auto" aria-live="polite">
      {entries.slice(0, 4).map((e) => {
        const url = e.hash ? txUrl(e.hash) : null;
        return (
          <div
            key={e.id}
            className={`rounded-lg border px-4 py-3 text-sm shadow-[0_8px_24px_-12px_rgba(16,48,43,0.35)] bg-surface ${
              e.state === "failed" ? "border-slash/40" : "border-line"
            }`}
          >
            <div className="flex items-start gap-3">
              <span
                className={`mt-1.5 size-2 shrink-0 rounded-full ${
                  e.state === "pending" ? "bg-turn animate-pulse" : e.state === "done" ? "bg-leaf" : "bg-slash"
                }`}
              />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink">
                  {e.label}
                  <span className="font-normal text-muted">
                    {e.state === "pending" ? (e.hash ? " · confirming" : " · confirm in wallet") : e.state === "done" ? " · confirmed" : " · failed"}
                  </span>
                </p>
                {e.error && <p className="mt-1 text-slash">{e.error}</p>}
                {url && (
                  <a href={url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-leaf underline underline-offset-2">
                    View on Snowtrace
                  </a>
                )}
                {e.hash && !url && <p className="mt-1 truncate text-muted tabular-nums">{e.hash}</p>}
              </div>
              {e.state !== "pending" && (
                <button onClick={() => onDismiss(e.id)} className="text-muted hover:text-ink" aria-label="Dismiss">
                  ×
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
