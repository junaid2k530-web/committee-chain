"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { parseUnits, type Address } from "viem";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { useTx } from "@/components/TxProvider";
import { Button, NotDeployed, Panel, StatusChip } from "@/components/ui";
import { committeeAbi, deployment, factoryAbi, TOKEN_DECIMALS, TOKEN_SYMBOL, toInfo } from "@/lib/contracts";
import { duration, money } from "@/lib/format";

export default function Home() {
  if (!deployment) return <NotDeployed />;
  return (
    <div className="flex flex-col gap-10">
      <Hero />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <CommitteeList />
        <CreateForm />
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section className="max-w-3xl">
      <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight text-balance sm:text-6xl">
        A committee where nobody can run off with the pot.
      </h1>
      <p className="mt-5 max-w-[60ch] text-lg leading-relaxed text-muted">
        Everyone pays in each round and one member takes the whole pot, in the order they joined. The contract holds
        the money instead of an organiser. Miss a payment and your deposit covers it, and the missed payment stays on
        your record across every committee.
      </p>
    </section>
  );
}

function CommitteeList() {
  const all = useReadContract({
    address: deployment!.factory,
    abi: factoryAbi,
    functionName: "getAllCommittees",
    query: { refetchInterval: 5000 },
  });
  const addrs = useMemo(() => [...((all.data as Address[] | undefined) ?? [])].reverse(), [all.data]);
  const infos = useReadContracts({
    contracts: addrs.map((address) => ({ address, abi: committeeAbi, functionName: "getInfo" })),
    query: { refetchInterval: 5000, enabled: addrs.length > 0 },
  });

  return (
    <Panel title="Committees" aside={<span className="text-sm text-muted tabular-nums">{addrs.length}</span>}>
      {all.isLoading && <p className="text-muted">Loading committees from the chain…</p>}
      {all.isError && <p className="text-slash">Couldn’t reach the network. Check your connection and refresh.</p>}
      {!all.isLoading && addrs.length === 0 && (
        <p className="text-muted">No committees yet. Start the first one with the form.</p>
      )}
      <ul className="-mx-4 divide-y divide-line sm:-mx-5">
        {addrs.map((addr, i) => {
          const r = infos.data?.[i];
          const info = r?.status === "success" ? toInfo(r.result) : null;
          return (
            <li key={addr}>
              <Link
                href={`/c/${addr}`}
                className="flex items-center justify-between gap-4 px-4 py-4 hover:bg-paper/70 sm:px-5"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold">{info?.name ?? "Loading…"}</p>
                  <p className="mt-0.5 text-sm text-muted tabular-nums">
                    {info
                      ? `${money(info.contribution)} ${TOKEN_SYMBOL} a round · ${info.memberCount}/${info.maxMembers} members`
                      : addr}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {info && <StatusChip status={info.status} />}
                  {info && (
                    <span className="text-sm tabular-nums text-muted">
                      Pot {money(info.contribution * info.maxMembers)}
                    </span>
                  )}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

const ROUND_OPTIONS = [
  { label: "1 minute (demo)", value: 60 },
  { label: "90 seconds (demo)", value: 90 },
  { label: "5 minutes", value: 300 },
  { label: "1 day", value: 86400 },
  { label: "30 days", value: 2592000 },
];

function CreateForm() {
  const { isConnected } = useAccount();
  const { run, busy } = useTx();
  const [name, setName] = useState("");
  const [contribution, setContribution] = useState("100");
  const [collateral, setCollateral] = useState("100");
  const [members, setMembers] = useState("3");
  const [round, setRound] = useState(90);
  const [done, setDone] = useState(false);

  const n = Number(members);
  const valid = name.trim().length > 0 && Number(contribution) > 0 && Number(collateral) >= 0 && n >= 2 && n <= 20;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setDone(false);
    const ok = await run("Create committee", (send) =>
      send("Create committee", {
        address: deployment!.factory,
        abi: factoryAbi,
        functionName: "createCommittee",
        args: [
          name.trim(),
          deployment!.token,
          parseUnits(contribution, TOKEN_DECIMALS),
          parseUnits(collateral || "0", TOKEN_DECIMALS),
          BigInt(n),
          BigInt(round),
        ],
      }),
    );
    if (ok) {
      setDone(true);
      setName("");
    }
  }

  const field = "mt-1 w-full rounded-md border border-line bg-surface px-3 py-2.5 text-ink focus:border-leaf focus:outline-none";
  return (
    <Panel title="Start a committee">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="text-sm font-medium">
          Name
          <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Hostel 7 committee" maxLength={60} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-medium">
            Pay each round
            <input className={field} inputMode="decimal" value={contribution} onChange={(e) => setContribution(e.target.value)} />
          </label>
          <label className="text-sm font-medium">
            Deposit to join
            <input className={field} inputMode="decimal" value={collateral} onChange={(e) => setCollateral(e.target.value)} />
          </label>
          <label className="text-sm font-medium">
            Members
            <input className={field} inputMode="numeric" value={members} onChange={(e) => setMembers(e.target.value)} />
          </label>
          <label className="text-sm font-medium">
            Round length
            <select className={field} value={round} onChange={(e) => setRound(Number(e.target.value))}>
              {ROUND_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {valid && (
          <p className="text-sm leading-relaxed text-muted">
            {n} members, {n} rounds of {duration(round)}. Each round one member receives{" "}
            <strong className="text-ink tabular-nums">
              {(Number(contribution) * n).toLocaleString()} {TOKEN_SYMBOL}
            </strong>
            .
          </p>
        )}
        <Button type="submit" disabled={!isConnected || !valid || !!busy}>
          {busy === "Create committee" ? "Creating…" : isConnected ? "Create committee" : "Connect a wallet to create"}
        </Button>
        {done && <p className="text-sm text-leaf">Committee created. It’s at the top of the list.</p>}
        {!valid && name.length > 0 && <p className="text-sm text-slash">Members must be between 2 and 20, and amounts above 0.</p>}
      </form>
    </Panel>
  );
}
