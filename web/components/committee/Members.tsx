"use client";

import type { Address } from "viem";
import { Panel } from "@/components/ui";
import { addressUrl, type CommitteeInfo } from "@/lib/contracts";
import { money, short } from "@/lib/format";
import type { MemberRow } from "@/lib/hooks";

export function Members({ members, info, me }: { members: MemberRow[]; info: CommitteeInfo; me?: Address }) {
  const active = info.status === 1;
  return (
    <Panel title="Members" aside={<span className="text-sm text-muted">in payout order</span>}>
      {members.length === 0 ? (
        <p className="text-muted">Nobody has joined yet. The first person to join receives the pot in round 1.</p>
      ) : (
        <div className="-mx-4 overflow-x-auto sm:-mx-5">
          <table className="w-full min-w-[36rem] whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-line text-left text-muted">
                <th className="px-4 py-2 font-medium sm:pl-5">Member</th>
                <th className="px-2 py-2 font-medium">{active ? `Paid round ${Number(info.currentRound) + 1}` : "Paid"}</th>
                <th className="px-2 py-2 text-right font-medium">Deposit left</th>
                <th className="px-2 py-2 font-medium">Record</th>
                <th className="px-4 py-2 font-medium sm:pr-5">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {members.map((m, i) => {
                const isMe = me && m.address.toLowerCase() === me.toLowerCase();
                const url = addressUrl(m.address);
                return (
                  <tr key={m.address} className={m.defaulted ? "bg-slash-soft/60" : isMe ? "bg-leaf/5" : undefined}>
                    <td className="px-4 py-3 sm:pl-5">
                      <span className="mr-2 text-muted tabular-nums">{i + 1}.</span>
                      {url ? (
                        <a href={url} target="_blank" rel="noreferrer" className="font-medium tabular-nums hover:underline">
                          {short(m.address)}
                        </a>
                      ) : (
                        <span className="font-medium tabular-nums">{short(m.address)}</span>
                      )}
                      {isMe && <span className="ml-2 text-leaf">you</span>}
                    </td>
                    <td className="px-2 py-3">
                      {active ? (
                        m.paidThisRound ? (
                          <span className="font-semibold text-leaf" aria-label="Paid">✓ Paid</span>
                        ) : (
                          <span className="text-muted" aria-label="Not paid">✗ Not yet</span>
                        )
                      ) : (
                        <span className="text-muted">–</span>
                      )}
                    </td>
                    <td className="px-2 py-3 text-right tabular-nums">{money(m.collateralLeft)}</td>
                    <td className="px-2 py-3 tabular-nums" title="Across all committees on Committee Chain">
                      <span className="text-leaf">{m.completed.toString()} finished</span>
                      <span className="text-muted"> · </span>
                      <span className={m.defaults > 0n ? "font-semibold text-slash" : "text-muted"}>
                        {m.defaults.toString()} missed
                      </span>
                    </td>
                    <td className="px-4 py-3 sm:pr-5">
                      <div className="flex flex-wrap gap-1.5">
                        {m.defaulted && (
                          <span className="rounded-full bg-slash px-2 py-0.5 text-xs font-semibold text-white">
                            Defaulted{m.missedRounds > 1n ? ` ×${m.missedRounds}` : ""}
                          </span>
                        )}
                        {m.received && (
                          <span className="rounded-full bg-leaf/10 px-2 py-0.5 text-xs font-semibold text-leaf">Received pot</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
