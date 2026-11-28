// Read-only access to the Committee contracts. No private keys, no transactions.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, fallback, http, formatUnits, getAddress, type Abi, type Address } from "viem";
import { avalancheFuji, hardhat } from "viem/chains";
// Fuji addresses + ABIs are imported (not read from disk) so they are bundled when deployed to Vercel.
import fujiDeploymentJson from "../deployments/fuji.json" with { type: "json" };
import committeeAbiJson from "../deployments/abi/Committee.json" with { type: "json" };
import factoryAbiJson from "../deployments/abi/CommitteeFactory.json" with { type: "json" };

const here = path.dirname(fileURLToPath(import.meta.url));
const voiceDir = path.resolve(here, "..");

export const NETWORK = process.env.NETWORK || "fuji";
// Own copy (voice/deployments, refreshed by `npm run sync` at the repo root).
// Files on disk are only read for local testing (NETWORK=localhost or DEPLOYMENTS_DIR set).
const useFiles = NETWORK !== "fuji" || !!process.env.DEPLOYMENTS_DIR;
const deploymentsDir = process.env.DEPLOYMENTS_DIR
  ? path.resolve(process.env.DEPLOYMENTS_DIR)
  : path.resolve(voiceDir, "deployments");

function readJson<T>(file: string): T {
  if (!fs.existsSync(file)) {
    throw new Error(`Missing ${file}. Run \`npm run sync\` in the repo root (after a deploy).`);
  }
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}

type Deployment = { network: string; chainId: number; token: Address; factory: Address; demoCommittee: Address };
export const deployment: Deployment = useFiles
  ? readJson<Deployment>(path.join(deploymentsDir, `${NETWORK}.json`))
  : (fujiDeploymentJson as Deployment);
const committeeAbi: Abi = useFiles
  ? readJson<Abi>(path.join(deploymentsDir, "abi", "Committee.json"))
  : (committeeAbiJson as Abi);
const factoryAbi: Abi = useFiles
  ? readJson<Abi>(path.join(deploymentsDir, "abi", "CommitteeFactory.json"))
  : (factoryAbiJson as Abi);

const chain = NETWORK === "fuji" ? avalancheFuji : hardhat;
// PublicNode first: the official Fuji RPC rate-limits per IP (429). Official stays as fallback. RPC_URL overrides.
const transport =
  NETWORK === "fuji"
    ? fallback([
        http(process.env.RPC_URL || "https://avalanche-fuji-c-chain-rpc.publicnode.com"),
        http("https://api.avax-test.network/ext/bc/C/rpc"),
      ])
    : http(process.env.RPC_URL || "http://127.0.0.1:8545");
export const client = createPublicClient({ chain, transport });

export const TOKEN_DECIMALS = 6;
export const fmt = (v: bigint) => {
  const s = formatUnits(v, TOKEN_DECIMALS);
  return s.endsWith(".0") ? s.slice(0, -2) : s;
};

export const STATUS = ["Open", "Active", "Completed"] as const;
export type Status = (typeof STATUS)[number];

export type CommitteeInfo = {
  address: Address;
  name: string;
  contribution: bigint;
  collateral: bigint;
  maxMembers: number;
  memberCount: number;
  status: Status;
  currentRound: number; // 0-based
  deadline: number; // unix seconds, 0 if not active
  reserve: bigint;
  paidThisRound: number;
};

export type MemberStatus = {
  joined: boolean;
  payoutRound: number; // 0-based
  roundsUntilPayout: number;
  paidThisRound: boolean;
  collateralLeft: bigint;
  defaulted: boolean;
  missedRounds: number;
  received: boolean;
};

export async function getAllCommittees(): Promise<Address[]> {
  return (await client.readContract({
    address: deployment.factory,
    abi: factoryAbi,
    functionName: "getAllCommittees",
  })) as Address[];
}

export async function getInfo(address: Address): Promise<CommitteeInfo> {
  const r = (await client.readContract({ address, abi: committeeAbi, functionName: "getInfo" })) as readonly [
    string, Address, bigint, bigint, bigint, bigint, number, bigint, bigint, bigint, bigint,
  ];
  return {
    address,
    name: r[0],
    contribution: r[2],
    collateral: r[3],
    maxMembers: Number(r[4]),
    memberCount: Number(r[5]),
    status: STATUS[Number(r[6])] ?? "Open",
    currentRound: Number(r[7]),
    deadline: Number(r[8]),
    reserve: r[9],
    paidThisRound: Number(r[10]),
  };
}

export async function getMembers(address: Address): Promise<Address[]> {
  return (await client.readContract({ address, abi: committeeAbi, functionName: "getMembers" })) as Address[];
}

export async function getMemberStatus(committee: Address, who: Address): Promise<MemberStatus> {
  const r = (await client.readContract({
    address: committee,
    abi: committeeAbi,
    functionName: "getMemberStatus",
    args: [who],
  })) as readonly [boolean, bigint, bigint, boolean, bigint, boolean, bigint, boolean];
  return {
    joined: r[0],
    payoutRound: Number(r[1]),
    roundsUntilPayout: Number(r[2]),
    paidThisRound: r[3],
    collateralLeft: r[4],
    defaulted: r[5],
    missedRounds: Number(r[6]),
    received: r[7],
  };
}

export async function getReputation(who: Address): Promise<{ completed: number; defaults: number }> {
  const r = (await client.readContract({
    address: deployment.factory,
    abi: factoryAbi,
    functionName: "getReputation",
    args: [who],
  })) as readonly [bigint, bigint];
  return { completed: Number(r[0]), defaults: Number(r[1]) };
}

export const toAddress = (a: string) => getAddress(a);
