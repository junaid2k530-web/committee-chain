"use client";

import Link from "next/link";
import type { Address } from "viem";
import { Panel, StatusChip } from "@/components/ui";
import { addressUrl, TOKEN_SYMBOL } from "@/lib/contracts";
import { duration, money, short } from "@/lib/format";
import { useCommittee, useNow, type MemberRow } from "@/lib/hooks";
import { Actions } from "./Actions";
import { Activity } from "./Activity";
import { Members } from "./Members";

export function CommitteeView({ address }: { address: Address }) {
  const c = useCommittee(address);
  const now = useNow();
  const { info, members, me } = c;

  if (c.isLoading) return <p className="text-muted">Reading the committee from the chain…</p>;
  if (c.isError || !info) {
    return (
      <Panel title="Couldn’t load this committee">
        <p className="text-muted">
          Check the address, or that your network is reachable.{" "}
          <Link href="/" className="text-leaf underline">
            Back to all committees
          </Link>
        </p>
      </Panel>
    );
  }

  const max = Number(info.maxMembers);
  const round = Number(info.currentRound);
  const active = info.status === 1;
  const left = active ? Number(info.deadline) - now : 0;
  const collected = info.paidThisRound * info.contribution;
  const fullPot = info.contribution * info.maxMembers;
  const explorer = addressUrl(address);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/" className="text-sm text-muted hover:text-ink">
          ← All committees
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{info.name}</h1>
          <StatusChip status={info.status} />
        </div>
        <p className="mt-1 text-sm text-muted">
          {money(info.contribution)} {TOKEN_SYMBOL} a round · {money(info.collateral)} {TOKEN_SYMBOL} deposit ·{" "}
          {explorer ? (
            <a href={explorer} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-ink">
              {short(address)}
            </a>
          ) : (
            short(address)
          )}
        </p>
      </div>

      <Rotation members={members} max={max} round={round} status={info.status} me={me} />

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
        <Stat label="Round">
          {info.status === 2 ? "Done" : info.status === 0 ? "Not started" : `${round + 1} of ${max}`}
        </Stat>
        <Stat label={info.status === 0 ? "Seats" : "Time left to pay"} tone={active && left <= 15 ? "slash" : undefined}>
          {active ? (left > 0 ? duration(left) : "Time’s up") : info.status === 0 ? `${max - Number(info.memberCount)} seats left` : "–"}
        </Stat>
        <Stat label="Pot this round">
          {active ? (
            <>
              {money(collected)}
              <span className="text-base font-normal text-muted"> / {money(fullPot)}</span>
            </>
          ) : (
            money(fullPot)
          )}
        </Stat>
        <Stat label="Reserve">{money(info.reserve)}</Stat>
      </div>

      {/* Phone: actions first (what can I do now?), then members and activity. Desktop: actions in the right column. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">
          <Actions committee={address} c={c} now={now} />
        </div>
        <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-1">
          <Members members={members} info={info} me={me} />
          <Activity key={address} address={address} me={me} />
        </div>
      </div>
    </div>
  );
}

function Stat({ label, children, tone }: { label: string; children: React.ReactNode; tone?: "slash" }) {
  return (
    <div className="bg-surface px-4 py-4">
      <p className="text-sm text-muted">{label}</p>
      <p className={`mt-1 font-display text-2xl font-semibold tabular-nums ${tone === "slash" ? "text-slash" : ""}`}>
        {children}
      </p>
    </div>
  );
}

/** The payout order: a real sequence, one seat per round. The current seat is the one that gets the pot. */
function Rotation({
  members,
  max,
  round,
  status,
  me,
}: {
  members: MemberRow[];
  max: number;
  round: number;
  status: number;
  me?: Address;
}) {
  const seats = Array.from({ length: max }, (_, i) => members[i]);
  return (
    <section aria-label="Payout order" className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      <h2 className="font-display text-lg font-semibold">Who gets the pot, and when</h2>
      <ol className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {seats.map((m, i) => {
          const isMe = m && me && m.address.toLowerCase() === me.toLowerCase();
          const current = status === 1 && i === round;
          const forfeited = m && m.defaulted && i < round && !m.received;
          let tone = "border-line bg-paper/60";
          let note = "Waiting";
          if (!m) {
            tone = "border-dashed border-line bg-transparent";
            note = "Seat open";
          } else if (m.received) {
            tone = "border-leaf/30 bg-leaf/5";
            note = "Received";
          } else if (forfeited) {
            tone = "border-slash/40 bg-slash-soft";
            note = "Lost payout";
          } else if (current) {
            tone = "border-turn bg-turn-soft ring-2 ring-turn/50";
            note = "Gets the pot now";
          } else if (status === 2) {
            note = m.defaulted ? "Lost payout" : "Received";
          }
          return (
            <li key={i} className={`min-w-[8.5rem] flex-1 rounded-lg border px-3 py-3 ${tone}`}>
              <p className="text-xs text-muted">Round {i + 1}</p>
              <p className="mt-1 truncate font-semibold tabular-nums">
                {m ? (isMe ? "You" : short(m.address)) : "—"}
              </p>
              <p className={`mt-0.5 text-sm ${current ? "font-semibold text-[#7a5205]" : forfeited ? "text-slash" : "text-muted"}`}>
                {note}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
