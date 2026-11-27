import type { Abi, Address } from "viem";
import { avalancheFuji, hardhat } from "viem/chains";
import networks from "@/deployments/networks.json";
import committeeAbiJson from "@/deployments/abi/Committee.json";
import factoryAbiJson from "@/deployments/abi/CommitteeFactory.json";
import tokenAbiJson from "@/deployments/abi/MockUSDT.json";

// Addresses come only from deployments/ (copied in by `npm run sync` at the repo root).
// NEXT_PUBLIC_NETWORK=localhost is for local testing against `npx hardhat node`; default is Fuji.
type Deployment = {
  network: string;
  chainId: number;
  token: Address;
  factory: Address;
  demoCommittee: Address;
  startBlock?: number;
};

export const NETWORK = process.env.NEXT_PUBLIC_NETWORK ?? "fuji";
const all = networks as Record<string, Deployment>;
export const deployment: Deployment | undefined = all[NETWORK];

export const chain = NETWORK === "localhost" ? hardhat : avalancheFuji;
export const explorer = NETWORK === "localhost" ? null : "https://testnet.snowtrace.io";

export const committeeAbi = committeeAbiJson as Abi;
export const factoryAbi = factoryAbiJson as Abi;
export const tokenAbi = tokenAbiJson as Abi;

export const TOKEN_DECIMALS = 6;
export const TOKEN_SYMBOL = "mUSDT";

export const STATUS = ["Open", "Active", "Completed"] as const;

export function txUrl(hash: string) {
  return explorer ? `${explorer}/tx/${hash}` : null;
}
export function addressUrl(addr: string) {
  return explorer ? `${explorer}/address/${addr}` : null;
}

// Typed shapes for the tuple returns (ABIs are loaded from JSON, so viem can't infer them)
export type CommitteeInfo = {
  name: string;
  token: Address;
  contribution: bigint;
  collateral: bigint;
  maxMembers: bigint;
  memberCount: bigint;
  status: number;
  currentRound: bigint;
  deadline: bigint;
  reserve: bigint;
  paidThisRound: bigint;
};

export function toInfo(r: unknown): CommitteeInfo {
  const a = r as readonly unknown[];
  return {
    name: a[0] as string,
    token: a[1] as Address,
    contribution: a[2] as bigint,
    collateral: a[3] as bigint,
    maxMembers: a[4] as bigint,
    memberCount: a[5] as bigint,
    status: Number(a[6]),
    currentRound: a[7] as bigint,
    deadline: a[8] as bigint,
    reserve: a[9] as bigint,
    paidThisRound: a[10] as bigint,
  };
}

export type MemberStatus = {
  joined: boolean;
  payoutRound: bigint;
  roundsUntilPayout: bigint;
  paidThisRound: boolean;
  collateralLeft: bigint;
  defaulted: boolean;
  missedRounds: bigint;
  received: boolean;
};

export function toMemberStatus(r: unknown): MemberStatus {
  const a = r as readonly unknown[];
  return {
    joined: a[0] as boolean,
    payoutRound: a[1] as bigint,
    roundsUntilPayout: a[2] as bigint,
    paidThisRound: a[3] as boolean,
    collateralLeft: a[4] as bigint,
    defaulted: a[5] as boolean,
    missedRounds: a[6] as bigint,
    received: a[7] as boolean,
  };
}
