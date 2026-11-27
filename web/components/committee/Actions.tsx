"use client";

import { useConnectModal } from "@rainbow-me/rainbowkit";
import { parseUnits, type Address } from "viem";
import { useAccount, useSwitchChain } from "wagmi";
import { useTx } from "@/components/TxProvider";
import { Button, Panel } from "@/components/ui";
import { chain, committeeAbi, deployment, TOKEN_DECIMALS, TOKEN_SYMBOL, tokenAbi } from "@/lib/contracts";
import { duration, money } from "@/lib/format";
import type { useCommittee } from "@/lib/hooks";

const FAUCET_AMOUNT = parseUnits("1000", TOKEN_DECIMALS);

export function Actions({
  committee,
  c,
  now,
}: {
  committee: Address;
  c: ReturnType<typeof useCommittee>;
  now: number;
}) {
  const { isConnected, chainId } = useAccount();
  const { openConnectModal } = useConnectModal();
  const { switchChain } = useSwitchChain();
  const { run, busy } = useTx();
  const { info, mine, balance, allowance, members } = c;
  if (!info) return null;

  const token = deployment!.token;
  const status = info.status;
  const max = Number(info.maxMembers);
  const round = Number(info.currentRound);
  const deadline = Number(info.deadline);
  const beforeDeadline = status === 1 && now <= deadline;
  const allPaid = status === 1 && Number(info.paidThisRound) === max;

  const joined = !!mine;
  const canJoin = status === 0 && !joined && members.length < max;
  const canLeave = status === 0 && joined;
  const canPay = status === 1 && joined && !mine!.paidThisRound && beforeDeadline;
  const canClose = status === 1 && (now > deadline || allPaid);

  // Approve only when the current allowance doesn't cover it. At join we approve the deposit plus every
  // round's payment, so each "Pay this round" later is a single transaction (matters in a live demo).
  const ensureAllowance = async (send: Parameters<Parameters<typeof run>[1]>[0], need: bigint, approveAmount: bigint) => {
    if ((allowance ?? 0n) >= need) return;
    await send(`Approve ${money(approveAmount)} ${TOKEN_SYMBOL}`, {
      address: token,
      abi: tokenAbi,
      functionName: "approve",
      args: [committee, approveAmount],
    });
  };

  const faucet = () =>
    run("Get test mUSDT", (send) =>
      send(`Get 1,000 test ${TOKEN_SYMBOL}`, { address: token, abi: tokenAbi, functionName: "faucet", args: [FAUCET_AMOUNT] }),
    );

  const join = () =>
    run("Join", async (send) => {
      await ensureAllowance(send, info.collateral, info.collateral + info.contribution * info.maxMembers);
      await send("Join committee", { address: committee, abi: committeeAbi, functionName: "join" });
    });

  const leave = () =>
    run("Leave", (send) => send("Leave committee", { address: committee, abi: committeeAbi, functionName: "leave" }));

  const pay = () =>
    run("Pay", async (send) => {
      const roundsLeft = BigInt(max - round);
      await ensureAllowance(send, info.contribution, info.contribution * roundsLeft);
      await send(`Pay round ${round + 1}`, { address: committee, abi: committeeAbi, functionName: "contribute" });
    });

  const close = () =>
    run("Close round", (send) =>
      send(`Close round ${round + 1}`, { address: committee, abi: committeeAbi, functionName: "closeRound" }),
    );

  const lowBalance = (need: bigint) => balance !== undefined && balance < need;

  if (!isConnected) {
    return (
      <Panel title="Take part">
        <p className="mb-4 text-muted">Connect a wallet on {chain.name} to join, pay and close rounds.</p>
        <Button className="w-full" onClick={openConnectModal}>
          Connect wallet
        </Button>
      </Panel>
    );
  }

  if (chainId !== chain.id) {
    return (
      <Panel title="Take part">
        <p className="mb-4 text-muted">Your wallet is on another network. This committee lives on {chain.name}.</p>
        <Button className="w-full" onClick={() => switchChain({ chainId: chain.id })}>
          Switch to {chain.name}
        </Button>
      </Panel>
    );
  }

  return (
    <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
      <Panel title="Your turn" aside={<span className="text-sm tabular-nums text-muted">{money(balance)} {TOKEN_SYMBOL}</span>}>
        <YourPosition c={c} now={now} />

        <div className="mt-4 flex flex-col gap-2">
          {status === 0 && !joined && (
            <Button onClick={join} disabled={!canJoin || !!busy || lowBalance(info.collateral)}>
              {busy === "Join" ? "Joining…" : `Join · lock ${money(info.collateral)} ${TOKEN_SYMBOL}`}
            </Button>
          )}
          {status === 1 && joined && (
            <Button onClick={pay} disabled={!canPay || !!busy || lowBalance(info.contribution)}>
              {busy === "Pay"
                ? "Paying…"
                : mine!.paidThisRound
                  ? `Paid for round ${round + 1}`
                  : beforeDeadline
                    ? `Pay ${money(info.contribution)} ${TOKEN_SYMBOL} for round ${round + 1}`
                    : "Too late to pay this round"}
            </Button>
          )}
          {status === 1 && (
            <Button variant="danger" onClick={close} disabled={!canClose || !!busy}>
              {busy === "Close round" ? "Closing…" : canClose ? `Close round ${round + 1} and pay out` : `Close round (after ${duration(deadline - now)})`}
            </Button>
          )}
          {canLeave && (
            <Button variant="quiet" onClick={leave} disabled={!!busy}>
              {busy === "Leave" ? "Leaving…" : "Leave and get deposit back"}
            </Button>
          )}
          <Button variant="quiet" onClick={faucet} disabled={!!busy}>
            {busy === "Get test mUSDT" ? "Minting…" : `Get 1,000 test ${TOKEN_SYMBOL}`}
          </Button>
        </div>

        {status === 0 && !joined && lowBalance(info.collateral) && (
          <p className="mt-3 text-sm text-slash">You need {money(info.collateral)} {TOKEN_SYMBOL} to join. Get test tokens first.</p>
        )}
        {status === 1 && canClose && (
          <p className="mt-3 text-sm text-muted">Anyone can close the round. Unpaid members lose part of their deposit.</p>
        )}
      </Panel>
    </aside>
  );
}

function YourPosition({ c, now }: { c: ReturnType<typeof useCommittee>; now: number }) {
  const { info, mine } = c;
  if (!info) return null;
  const round = Number(info.currentRound);
  if (!mine) {
    if (info.status === 0)
      return (
        <p className="text-muted">
          Join now and you’ll receive the pot in <strong className="text-ink">round {c.members.length + 1}</strong>.
        </p>
      );
    return <p className="text-muted">You’re not a member of this committee.</p>;
  }
  const myRound = Number(mine.payoutRound);
  const pot = money(info.contribution * info.maxMembers);
  let line: React.ReactNode;
  if (mine.received) line = <>You’ve received your pot. Keep paying until the last round to get your deposit back.</>;
  else if (mine.defaulted) line = <span className="text-slash">You missed a payment, so you’ve lost your payout and your deposit.</span>;
  else if (info.status === 0) line = <>You receive the pot in <strong>round {myRound + 1}</strong>. Waiting for all seats to fill.</>;
  else if (myRound === round) line = <>This round’s pot of <strong className="tabular-nums">{pot} {TOKEN_SYMBOL}</strong> is yours once the round closes.</>;
  else line = <>You receive <strong className="tabular-nums">{pot} {TOKEN_SYMBOL}</strong> in round {myRound + 1}, {myRound - round} round{myRound - round === 1 ? "" : "s"} from now.</>;
  const late = info.status === 1 && !mine.paidThisRound && now > Number(info.deadline);
  return (
    <div className="flex flex-col gap-2 text-ink">
      <p className="leading-relaxed">{line}</p>
      {info.status === 1 && !mine.paidThisRound && !late && (
        <p className="rounded-md bg-turn-soft px-3 py-2 text-sm text-[#7a5205]">
          You haven’t paid round {round + 1} yet. {duration(Number(info.deadline) - now)} left.
        </p>
      )}
      {late && (
        <p className="rounded-md bg-slash-soft px-3 py-2 text-sm text-slash">
          You missed round {round + 1}. Your deposit will cover it when the round closes.
        </p>
      )}
    </div>
  );
}
