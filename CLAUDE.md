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
/voice            Vapi tool backend + agent   (Owner: Junaid) — BUILT, tested on Fuji + local chain (see "Voice" below)
/pitch            Deck, demo script, video    (Owner: 3rd member / whoever is free)
```

## Chain details
- Network: Avalanche **Fuji** C-Chain testnet, chainId **43113**, RPC `https://api.avax-test.network/ext/bc/C/rpc`
- Explorer: https://testnet.snowtrace.io
- **DEPLOYED (Nov 28)** via Remix + Core wallet (no private key on any laptop). MockUSDT and CommitteeFactory are
  verified on Routescan/Sourcify. The demo committee was created with **180s rounds** (not the 90s deploy.js default).
  Source used in Remix: `scripts/CommitteeChain.flat.sol` (solc 0.8.24, optimizer 200, EVM paris, no viaIR).
  To add a fresh committee for another rehearsal, call `createCommittee` on the factory (web app form or Remix).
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
- **LIVE: https://committee-chain-giki.vercel.app** (Vercel team "hack", project committee-chain, auto-deploys every push to `main`).
  The original committee-chain.vercel.app is flagged as malicious by Core's scanner (Blockaid false positive); use the giki address.
- "Ask in Urdu" button (components/VoiceButton.tsx) starts a Vapi web call with the connected wallet; needs
  NEXT_PUBLIC_VAPI_PUBLIC_KEY (set in Vercel as Config type, and in web/.env.local locally).
- RPC: reads go to PublicNode (`avalanche-fuji-c-chain-rpc.publicnode.com`) with the official Fuji RPC as fallback.
  The official one rate-limits per IP (429, shows up as a CORS error) and caps eth_getLogs at 100 blocks — don't make it primary again.

## Voice (/voice)
Express + viem, read-only. Run: `cd voice && npm install && npm start` (port 3001, `NETWORK=fuji` default). See voice/README.md.
- **LIVE: https://committee-chain-voice.vercel.app** (separate Vercel project, root `voice`). The Vapi agent's tools point at `/vapi` there,
  so no laptop or tunnel is needed. Caller resolution: website wallet (call variableValues) > phone number > DEFAULT_PHONE.
- Vapi POSTs tool calls to `/vapi`; tools `get_my_status`, `get_committee_status`, `get_reputation` return short Roman-Urdu text.
  The caller's own number (`call.customer.number`) is used, so nobody has to say their number.
- Phone → wallet map: `voice/users.json` (fill in the 3 demo wallets + the phones you call from).
- Curl test without Vapi: `curl "http://localhost:3001/tools/get_committee_status"`.
- Assistant config: `voice/vapi/assistant.json`; `npm run create-assistant` pushes it to Vapi (needs VAPI_API_KEY + PUBLIC_URL in voice/.env).
- Local rehearsal: `npx hardhat node`, deploy with `--network localhost`, `scripts/simulate-local.js` (A,B pay, C skips; `STEP=close` slashes C),
  then `NETWORK=localhost DEPLOYMENTS_DIR=../deployments npm start` in /voice (localhost.json is never synced/committed).

## Known limitation (say it in the pitch, don't hide it)
If someone who already received the pot stops paying, collateral covers only ~1 missed round; later pots can be short.
Mitigations: configurable collateral, reputation record, reserve from forfeited payouts. Payout order = join order
(deliberate: on-chain randomness without VRF can be rigged).
