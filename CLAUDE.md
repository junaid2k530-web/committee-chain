# Committee Chain — project context for Claude Code

## What this is
Hackathon project for **Team1 Pakistan Basecamp Hackathon (Avalanche)** at GIKI, Nov 27–29 2026.
Submissions close **Nov 29**. Judging: Technical execution 40%, Innovation 20%, Ecosystem impact 20%, Real-world problem 20%.
Tracks we target: **DeFi** + **Social Impact**.

**Idea:** an on-chain "committee" (BC / ROSCA — the rotating savings pool common in Pakistan).
A smart contract replaces the organizer: members lock collateral, pay every round, the contract pays the pot
to one member per round in fixed join order, and slashes anyone who misses a payment. A factory contract keeps
a cross-committee **reputation record** (completed committees vs missed payments) = credit history for the unbanked.
An **Urdu voice agent (Vapi)** lets non-crypto users call and ask "meri baari kab hai?", "mera payment hua?".

## Repo layout
```
/contracts        Solidity (DONE, tested — 9 passing tests)
  Committee.sol         one committee: join / leave / contribute / closeRound / views
  CommitteeFactory.sol  creates committees, stores reputation
  MockUSDT.sol          6-decimal test stablecoin with public faucet(amount), max 10,000 per call
/test             Hardhat tests (npm test)
/scripts/deploy.js     deploys token + factory + 1 demo committee (3 members, 100/round, 100 collateral, 90s rounds;
                       override with DEMO_ROUND_SECONDS in .env, min 60)
                       writes deployments/<network>.json and deployments/abi/*.json, then runs sync-deployments.js
/scripts/sync-deployments.js  copies deployments/ into web/deployments/ and voice/deployments/ (`npm run sync`)
/web              Next.js frontend            (Owner: Hamza) — BUILT, tested on a local chain (see "Web app" below)
/voice            Vapi tool backend + agent   (Owner: Junaid)
/pitch            Deck, demo script, video    (Owner: 3rd member / whoever is free)
```

## Chain details
- Network: Avalanche **Fuji** C-Chain testnet, chainId **43113**, RPC `https://api.avax-test.network/ext/bc/C/rpc`
- Explorer: https://testnet.snowtrace.io
- Addresses: read from `deployments/fuji.json` — never hardcode them anywhere else.
- ABIs: `deployments/abi/Committee.json`, `CommitteeFactory.json`, `MockUSDT.json`
- **Apps read their OWN copy**: /web imports from `web/deployments/`, /voice from `voice/deployments/`.
  Never import `../deployments` from an app: Vercel/Render only upload the app's folder, so it breaks in production.
  The root `deployments/` is the source; `npm run sync` refreshes the copies. Commit the copies.
- Token has 6 decimals. Always use parseUnits(x, 6) / formatUnits(x, 6).

## Contract API (what frontend + voice use)
Writes (user wallet):
- `MockUSDT.faucet(amount)` → free test tokens
- `MockUSDT.approve(committee, amount)` → needed before join() and contribute()
- `Factory.createCommittee(name, token, contribution, collateral, maxMembers, roundDuration)`
- `Committee.join()` (pulls `collateral`), `Committee.leave()` (only before start)
- `Committee.contribute()` (pulls `contribution`, before deadline only)
- `Committee.closeRound()` (anyone; after deadline, or early if all paid)
Reads:
- `Factory.getAllCommittees()`, `Factory.getReputation(addr)` → (completed, defaults)
- `Committee.getInfo()` → (name, token, contribution, collateral, maxMembers, memberCount, status[0 Open,1 Active,2 Completed], currentRound, deadline, reserve, paidThisRound)
- `Committee.getMembers()` → address[] in payout order
- `Committee.getMemberStatus(addr)` → (joined, payoutRound, roundsUntilPayout, paidThisRound, collateralLeft, defaulted, missedRounds, received)
Events: Joined, Left, Started, Contributed, Slashed, PayoutSent, PayoutForfeited, ReserveUsed, Completed

## Rules for working in this repo
- Do NOT change contract logic without re-running `npm test`. If tests fail, fix before anything else.
- If a contract changes, redeploy and commit the new `deployments/` + `web/deployments/` + `voice/deployments/` so others pick it up.
- Demo timing: a round's clock starts when the LAST member joins. Have all 3 demo wallets join right before the demo,
  approve a large amount at join time so paying is one tx, and close the round as soon as the deadline passes.
- Each person works in their own folder (/web, /voice, /pitch) to avoid merge conflicts.
- Never commit `.env` or private keys.
- Demo-first: everything must work for the live 3-wallet demo (see /pitch/DEMO.md once written).

## Web app (/web)
Next.js 16 + wagmi 2 + viem + RainbowKit. Run: `cd web && npm install && npm run dev`.
- Addresses come from `web/deployments/networks.json` (written by `npm run sync`). Shows "Contracts not deployed yet" until Fuji is deployed.
- `NEXT_PUBLIC_NETWORK=localhost` in `web/.env.local` points it at `npx hardhat node` (deploy with `npx hardhat run scripts/deploy.js --network localhost`). Default is Fuji.
- Optional `NEXT_PUBLIC_WC_PROJECT_ID` (WalletConnect Cloud) adds mobile QR wallets; Core/MetaMask/Rabby work without it.
- Every write is simulated against the `pending` block first, so reverts show the contract's own reason. Don't switch to `latest`: it can be seconds stale and wrongly say "Round still running".
- `next.config.ts` aliases `@x402/*` to a stub: optional deps of wagmi's Base connector that break the Turbopack build. Leave it.
- Join approves deposit + every round's payment in one go, so "Pay this round" is one tx during the demo.
- Vercel: set Root Directory = `web`. Commit `web/deployments/` after the Fuji deploy.

## Known limitation (say it in the pitch, don't hide it)
If someone who already received the pot stops paying, collateral covers only ~1 missed round; later pots can be short.
Mitigations: configurable collateral, reputation record, reserve from forfeited payouts. Payout order = join order
(deliberate: on-chain randomness without VRF can be rigged).
