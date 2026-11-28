// The three Vapi tools. Each returns one short Roman-Urdu text the agent turns into spoken Urdu.
import { getAddress, isAddress, type Address } from "viem";
import {
  deployment,
  fmt,
  getAllCommittees,
  getInfo,
  getMemberStatus,
  getMembers,
  getReputation,
  toAddress,
  type CommitteeInfo,
  type MemberStatus,
} from "./chain.js";
import { findByAddress, findByPhone, nameOf, type User } from "./users.js";

/** wallet = the connected wallet when the call starts from our website; phone = the caller's number on a phone call. */
export type ToolArgs = { phone?: string; wallet?: string; committee?: string };

/** Who is asking: the website's connected wallet wins, then the caller's phone number. */
function resolveUser(args: ToolArgs): User | undefined {
  if (args.wallet && isAddress(args.wallet)) {
    const address = getAddress(args.wallet);
    return findByAddress(address) ?? { name: "", address, phone: "" };
  }
  return args.phone ? findByPhone(args.phone) : undefined;
}

/** "Member A, " for known demo users; nothing for an unknown wallet (the agent just says "aap"). */
const hi = (u: User) => (u.name ? `${u.name}, ` : "");

const now = () => Math.floor(Date.now() / 1000);

function timeLeft(deadline: number): string {
  const s = deadline - now();
  if (s <= 0) return "waqt khatam ho chuka hai, ab round close kiya ja sakta hai";
  const m = Math.floor(s / 60);
  const sec = s % 60;
  if (m >= 60 * 24) return `${Math.floor(m / 1440)} din baqi hain`;
  if (m >= 60) return `${Math.floor(m / 60)} ghante ${m % 60} minute baqi hain`;
  return m > 0 ? `${m} minute ${sec} second baqi hain` : `sirf ${sec} second baqi hain`;
}

const NOT_REGISTERED =
  "Yeh phone number kisi wallet se linked nahi hai. Website par apna wallet connect kar ke dobara poochein, ya committee team se apna number register karwayein.";

/** Pick the committee to talk about: explicit address, else the user's most relevant one, else the demo one. */
async function pickCommittee(args: ToolArgs, who?: Address): Promise<{ info: CommitteeInfo; me?: MemberStatus }> {
  if (args.committee) {
    const info = await getInfo(toAddress(args.committee));
    return { info, me: who ? await getMemberStatus(info.address, who) : undefined };
  }
  if (who) {
    const all = (await getAllCommittees()).slice().reverse(); // newest first
    const rows = await Promise.all(
      all.map(async (a) => ({ info: await getInfo(a), me: await getMemberStatus(a, who) })),
    );
    const mine = rows.filter((r) => r.me.joined);
    const rank = { Active: 0, Open: 1, Completed: 2 } as const;
    mine.sort((x, y) => rank[x.info.status] - rank[y.info.status]);
    if (mine[0]) return mine[0];
  }
  const info = await getInfo(deployment.demoCommittee);
  return { info, me: who ? await getMemberStatus(info.address, who) : undefined };
}

export async function getMyStatus(args: ToolArgs): Promise<string> {
  const user = resolveUser(args);
  if (!user) return NOT_REGISTERED;

  const { info, me } = await pickCommittee(args, user.address);
  if (!me || !me.joined) {
    return `${hi(user)}aap abhi "${info.name}" committee ke member nahi hain.`;
  }

  const parts: string[] = [];
  const turn = me.payoutRound + 1;

  if (info.status === "Open") {
    parts.push(
      `${hi(user)}"${info.name}" abhi shuru nahi hui. ${info.memberCount} mein se ${info.maxMembers} members aa chuke hain.`,
      `Aap ka number ${turn} hai, yani aap ko pot round ${turn} mein milega.`,
    );
    return parts.join(" ");
  }

  if (info.status === "Completed") {
    parts.push(`${hi(user)}"${info.name}" mukammal ho chuki hai.`);
    parts.push(me.received ? "Aap apna pot le chuke hain." : "Aap ka pot defaulter hone ki wajah se zabt ho gaya.");
    parts.push(me.defaulted ? `Aap ne ${me.missedRounds} payment miss ki thi.` : "Aap ne har payment waqt par ki, shukriya!");
    return parts.join(" ");
  }

  // Active
  const round = info.currentRound + 1;
  parts.push(`${hi(user)}"${info.name}" ka round ${round} chal raha hai, kul ${info.maxMembers} rounds.`);

  if (me.received) parts.push("Aap apna pot pehle hi le chuke hain.");
  else if (me.defaulted) parts.push(`Payment miss karne ki wajah se aap ka round ${turn} wala pot zabt ho jayega.`);
  else if (me.roundsUntilPayout === 0) {
    parts.push(`Mubarak ho, is round mein aap ki baari hai! Pot ${fmt(info.contribution * BigInt(info.maxMembers))} USDT ka hai.`);
  } else {
    parts.push(`Aap ki baari round ${turn} mein hai, yani ${me.roundsUntilPayout} round baad.`);
  }

  if (me.paidThisRound) parts.push("Is round ki payment ho chuki hai.");
  else parts.push(`Is round ki ${fmt(info.contribution)} USDT payment abhi baqi hai, ${timeLeft(info.deadline)}.`);

  parts.push(`Aap ka collateral ${fmt(me.collateralLeft)} USDT bacha hai.`);
  if (me.defaulted) parts.push(`Aap ${me.missedRounds} dafa payment miss kar chuke hain.`);
  return parts.join(" ");
}

export async function getCommitteeStatus(args: ToolArgs): Promise<string> {
  const user = resolveUser(args);
  const { info } = await pickCommittee(args, user?.address);

  if (info.status === "Open") {
    return `"${info.name}" abhi members ka intezar kar rahi hai: ${info.memberCount} mein se ${info.maxMembers} seats bhar chuki hain. Har round ${fmt(info.contribution)} USDT, collateral ${fmt(info.collateral)} USDT.`;
  }
  if (info.status === "Completed") {
    return `"${info.name}" ke tamam ${info.maxMembers} rounds mukammal ho chuke hain aur paisa taqseem ho chuka hai.`;
  }

  const members = await getMembers(info.address);
  const recipient = members[info.currentRound];
  const unpaid = info.maxMembers - info.paidThisRound;
  return [
    `"${info.name}": round ${info.currentRound + 1} of ${info.maxMembers}.`,
    `${info.maxMembers} mein se ${info.paidThisRound} members payment kar chuke hain${unpaid > 0 ? `, ${unpaid} baqi` : ", sab ne de diya"}.`,
    `Is round ka pot ${nameOf(recipient)} ko milega.`,
    `Waqt: ${timeLeft(info.deadline)}.`,
    info.reserve > 0n ? `Reserve mein ${fmt(info.reserve)} USDT hain.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export async function getReputationText(args: ToolArgs): Promise<string> {
  const user = resolveUser(args);
  if (!user) return NOT_REGISTERED;
  const { completed, defaults } = await getReputation(user.address);
  if (completed === 0 && defaults === 0) {
    return `${hi(user)}aap ka abhi koi record nahi hai. Pehli committee mukammal karein to aap ki credit history shuru ho jayegi.`;
  }
  const verdict =
    defaults === 0 ? "Aap ka record bilkul saaf hai, bohat acha!" : defaults === 1 ? "Ek payment miss hui hai, aage dhyan rakhein." : "Kai payments miss hui hain, is se aap ka record kharab hota hai.";
  return `${hi(user)}aap ne ${completed} committees bina kisi default ke mukammal ki hain aur ${defaults} payments miss ki hain. ${verdict}`;
}

export const TOOLS: Record<string, (a: ToolArgs) => Promise<string>> = {
  get_my_status: getMyStatus,
  get_committee_status: getCommitteeStatus,
  get_reputation: getReputationText,
};
