"use client";

import { useEffect, useState } from "react";
import type { Address } from "viem";
import { useAccount, useReadContracts } from "wagmi";
import {
  committeeAbi,
  deployment,
  factoryAbi,
  tokenAbi,
  toInfo,
  toMemberStatus,
  type MemberStatus,
} from "./contracts";

const REFRESH = 5000;

/** Current unix time in seconds, ticking every second (for countdowns). */
export function useNow() {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export type MemberRow = MemberStatus & { address: Address; completed: bigint; defaults: bigint };

/** Everything the committee page needs, refreshed every 5 seconds. */
export function useCommittee(address: Address) {
  const { address: me } = useAccount();

  const base = useReadContracts({
    contracts: [
      { address, abi: committeeAbi, functionName: "getInfo" },
      { address, abi: committeeAbi, functionName: "getMembers" },
    ],
    query: { refetchInterval: REFRESH },
  });

  const info = base.data?.[0]?.status === "success" ? toInfo(base.data[0].result) : undefined;
  const memberAddrs = (base.data?.[1]?.status === "success" ? base.data[1].result : []) as Address[];

  const per = useReadContracts({
    contracts: memberAddrs.flatMap((m) => [
      { address, abi: committeeAbi, functionName: "getMemberStatus", args: [m] },
      { address: deployment!.factory, abi: factoryAbi, functionName: "getReputation", args: [m] },
    ]),
    query: { refetchInterval: REFRESH, enabled: memberAddrs.length > 0 },
  });

  const members: MemberRow[] = memberAddrs.map((m, i) => {
    const s = per.data?.[i * 2];
    const r = per.data?.[i * 2 + 1];
    const status = s?.status === "success" ? toMemberStatus(s.result) : undefined;
    const rep = r?.status === "success" ? (r.result as readonly [bigint, bigint]) : undefined;
    return {
      address: m,
      ...(status ?? {
        joined: true,
        payoutRound: BigInt(i),
        roundsUntilPayout: 0n,
        paidThisRound: false,
        collateralLeft: 0n,
        defaulted: false,
        missedRounds: 0n,
        received: false,
      }),
      completed: rep?.[0] ?? 0n,
      defaults: rep?.[1] ?? 0n,
    };
  });

  const wallet = useReadContracts({
    contracts: me
      ? [
          { address: deployment!.token, abi: tokenAbi, functionName: "balanceOf", args: [me] },
          { address: deployment!.token, abi: tokenAbi, functionName: "allowance", args: [me, address] },
        ]
      : [],
    query: { refetchInterval: REFRESH, enabled: !!me },
  });

  const balance = wallet.data?.[0]?.status === "success" ? (wallet.data[0].result as bigint) : undefined;
  const allowance = wallet.data?.[1]?.status === "success" ? (wallet.data[1].result as bigint) : undefined;
  const mine = me ? members.find((m) => m.address.toLowerCase() === me.toLowerCase()) : undefined;

  return {
    info,
    members,
    me,
    mine,
    balance,
    allowance,
    isLoading: base.isLoading,
    isError: base.isError || (base.data?.[0]?.status === "failure"),
  };
}
