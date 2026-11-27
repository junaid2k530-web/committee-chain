# Committee Chain — on-chain BC (ROSCA) on Avalanche

## Setup (once)
1. Install Node.js 20+ and VS Code.
2. In this folder: `npm install`
3. `npm test` → should show **9 passing**.

## Deploy to Fuji
1. Create a NEW MetaMask/Core wallet used only for testnet. Export its private key.
2. Copy `.env.example` to `.env`, paste the key.
3. Get test AVAX: Avalanche Builder Hub → Console → Faucet (network: Fuji C-Chain).
4. `npm run deploy` → prints addresses and saves `deployments/fuji.json`.
5. Verify (shows source code on Snowtrace, judges like this):
   `npx hardhat verify --network fuji <MockUSDT address>`
   `npx hardhat verify --network fuji <Factory address>`

## Contract rules
- Join by locking collateral. Payout order = join order.
- Every round each member pays `contribution` before the deadline.
- After the deadline (or once all have paid) anyone calls `closeRound()`.
- Missed payment → collateral slashed, member marked defaulter (recorded in factory reputation).
- Defaulter who hasn't received yet → loses their payout; it goes to a reserve.
- End: honest members get collateral back + equal share of the reserve.

## Functions the frontend / voice agent use
- `token.faucet(amount)` – free test mUSDT (6 decimals)
- `token.approve(committee, amount)` then `committee.join()` / `committee.contribute()`
- `committee.closeRound()`
- `committee.getInfo()` / `committee.getMemberStatus(address)` / `committee.getMembers()`
- `factory.createCommittee(...)`, `factory.getAllCommittees()`, `factory.getReputation(address)`
