# Handoff: where step 0 stands (Nov 28, 2026)

## UPDATE: step 0 is DONE — contracts are live on Fuji
Deployed from Remix with the Core wallet (no deployer key needed, so the wallet steps below were skipped):

| Contract | Address |
|---|---|
| MockUSDT (verified) | `0x774ebEaef056A513A2c1E2cC359802894466Ba51` |
| CommitteeFactory (verified) | `0xf18ce81c29a5FC6FbAD021fC76A006EcbBe7AFc1` |
| GIKI Demo Committee (3 members, 100/round, 100 collateral, **180s rounds**) | `0x8fc883297f4D27Ff53b528537A2EA423AE39b3b2` |

`deployments/`, `web/deployments/` and `voice/deployments/` are synced and committed (startBlock 61733626).
`/voice` is built and answers from Fuji. Next: Hamza deploys `web/` to Vercel; Junaid fills `voice/users.json` and connects Vapi.
The original step-0 notes below are kept for reference.

---

Open this folder in Claude Code and say: **"Read HANDOFF.md and CLAUDE.md, then finish step 0."**

## Done
- Contracts: 9 tests passing.
- `web/`: full frontend, built and tested end to end on a local chain. It shows "Contracts not deployed yet" until Fuji is deployed.
- `scripts/deploy.js`: 90s demo rounds; it copies addresses and ABIs into `web/deployments/` (and `voice/` once that folder exists).
- Repo: https://github.com/junaid2k530-web/committee-chain
- Git identity for commits in this repo: `junaid2k530-web <junaid2k530-web@users.noreply.github.com>`.

## Not done: deploy to Fuji
The old laptop's deployer wallet was never funded, so it was dropped. Make a new one on this laptop.

1. Set up the project:
   ```
   git clone https://github.com/junaid2k530-web/committee-chain.git
   cd committee-chain
   npm install
   npm test            # 9 passing
   cd web && npm install && cd ..
   ```
2. Create the deployer wallet. This writes `.env` (which git ignores) and prints the address:
   ```
   npm run wallet
   ```
3. Fund that address with about **0.05 AVAX on Fuji C-Chain**. Fuji gas is around 160 wei, so the whole deploy costs under 0.01 AVAX.
   - Your Core wallet (C-Chain `0xd2E185Fc860faB741892C9783F9D85043238330C`) has **0.49 AVAX "pending import"** from the P-Chain.
   - To get it: go to https://build.avax.network/console/primary-network/c-p-bridge, set **P-Chain → C-Chain**, click **Import 0.490000 AVAX to C-Chain**, and approve in Core. Core must be set up on this laptop with the same recovery phrase.
   - Then in Core, **Send** 0.05 AVAX on Avalanche C-Chain (Fuji, Testnet Mode on) to the new deployer address.
4. Deploy and verify:
   ```
   npm run deploy
   npx hardhat verify --network fuji <token address from deployments/fuji.json>
   npx hardhat verify --network fuji <factory address from deployments/fuji.json>
   ```
5. Build the web app and push the addresses:
   ```
   cd web && npm run build && cd ..
   git add -A
   git commit -m "Deploy to Fuji"
   git push
   ```
   Commit `deployments/` and `web/deployments/`. Never commit `.env`.

## After that
- Send the repo link to the team.
- Hamza deploys `web/` to Vercel with Root Directory set to `web`.
- Junaid starts `/voice` (see TEAM_PLAN.md).
