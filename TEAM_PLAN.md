# Team plan — tonight

## 0. Junaid, first (15 min) — everyone else waits for this
1. Unzip, `npm install`, `npm test` → 9 passing.
2. Make a fresh testnet wallet, put its key in `.env`, get Fuji AVAX from the Builder Hub faucet.
3. `npm run deploy` → creates `deployments/fuji.json` + `deployments/abi/` (demo rounds are 90s).
4. Create a GitHub repo, push everything (`.env` is gitignored — check it's not pushed).
5. Send the repo link to the team. Everyone: `git clone`, `npm install`, open the folder, run `claude`.

---

## Hamza — /web (frontend). Paste into Claude Code:

> Read CLAUDE.md. Build the frontend in /web: Next.js (App Router) + TypeScript + Tailwind + wagmi + viem + RainbowKit,
> on Avalanche Fuji only. After creating the Next.js app in /web, run `npm run sync` from the repo root; it copies addresses + ABIs into web/deployments/. Import ONLY from web/deployments/ (fuji.json and abi/), never ../deployments (breaks on Vercel).
> Pages:
> 1. Home: list all committees from Factory.getAllCommittees() with name, members x/y, status, contribution. "Create committee" form.
> 2. Committee page /c/[address]: info card (round, deadline countdown, pot, reserve), member table in payout order
>    showing paid this round ✓/✗, collateral left, defaulted badge, received badge, and each member's reputation from the factory.
>    Buttons: Get test mUSDT (faucet 1000), Join (approve + join), Pay this round (approve + contribute), Close round.
>    Disable buttons that don't apply; show clear errors from reverts.
> 3. Activity feed from contract events (Contributed, Slashed, PayoutSent, PayoutForfeited) — the Slashed event should look dramatic, it is the demo moment.
> Auto-refresh every 5 seconds. Show amounts in mUSDT (6 decimals). Show the explorer link for every tx.
> Make it look clean and trustworthy, mobile friendly. Deploy to Vercel at the end.

---

## Junaid — /voice (Vapi Urdu agent). Paste into Claude Code:

> Read CLAUDE.md. Build /voice: a small Node/TypeScript (Express or Next API) server that Vapi calls as tools.
> Use viem to READ ONLY from Fuji (no private keys, no transactions). After creating /voice, run `npm run sync` from the repo root and load addresses/ABIs ONLY from voice/deployments/ (never ../deployments, it breaks when deployed).
> A simple phone-number → wallet address map in a JSON file (demo users).
> Tools (each returns short plain text the agent can speak):
>  - get_my_status(phone): my position, rounds until my payout, have I paid this round, collateral left, defaulted?
>  - get_committee_status(): current round, time left, how many paid, who receives this round
>  - get_reputation(phone): committees completed vs missed payments
> Also write the Vapi assistant config: system prompt in Urdu/Roman Urdu, speaks Urdu, short answers, never asks for private keys,
> and the tool definitions pointing at the server. Expose the server with ngrok or deploy to Render/Railway.
> Bonus only if time: an outbound reminder call to members who haven't paid with < 1 minute left.

---

## 3rd member (or whoever finishes first) — /pitch

> Read CLAUDE.md. In /pitch write: DEMO.md (exact 3-minute live demo script with 3 wallets: A, B pay, C skips →
> close round → C slashed, A still gets full pot → call voice agent and ask in Urdu), a 6-slide pitch outline
> (problem with real numbers about committees in Pakistan — research and cite sources, solution, live demo, why Avalanche,
> reputation = credit history, limitations + roadmap: each committee network as its own Avalanche L1),
> and answers to the 5 hardest judge questions.
> Also prepare 3 demo wallets in Core, each with Fuji AVAX and 10,000 mUSDT.

---

## Before sleeping — check this
- [ ] Contracts on Fuji and verified on Snowtrace
- [ ] Repo on GitHub, everyone cloned
- [ ] Web: committee page reads live data from Fuji (buttons can be finished tomorrow)
- [ ] Voice: one tool answering from Fuji when tested with curl
- [ ] 3 demo wallets funded

## Tomorrow
- Morning: finish buttons + event feed, connect Vapi to the server, live phone test.
- Afternoon: full demo rehearsal 3 times. Record a backup video. Submit early.
