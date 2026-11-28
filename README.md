# Committee Chain — on-chain BC (ROSCA) on Avalanche

A committee (BC) where nobody can run off with the pot. A smart contract holds the money, pays each round's pot in join order, takes a missed payment from the member's deposit, and keeps a cross-committee payment record. An Urdu voice agent answers "meri baari kab hai?" from the same contracts.

## Live on Avalanche Fuji
| | |
|---|---|
| Web app | https://committee-chain-giki.vercel.app |
| Voice agent tools (Vapi calls these) | https://committee-chain-voice.vercel.app/health |
| CommitteeFactory (verified) | [`0xf18ce81c29a5FC6FbAD021fC76A006EcbBe7AFc1`](https://testnet.snowtrace.io/address/0xf18ce81c29a5FC6FbAD021fC76A006EcbBe7AFc1) |
| MockUSDT (verified) | [`0x774ebEaef056A513A2c1E2cC359802894466Ba51`](https://testnet.snowtrace.io/address/0x774ebEaef056A513A2c1E2cC359802894466Ba51) |
| A full 3-round demo committee | [`0xf93fa66d5Eb9E3fD5d01b734D12a9a1fB9e3fD52`](https://testnet.snowtrace.io/address/0xf93fa66d5Eb9E3fD5d01b734D12a9a1fB9e3fD52) |

**Try it:** connect Core or MetaMask on Fuji, press "Get 1,000 test mUSDT", then join a committee or start one.
Press **Ask in Urdu** in the header to talk to the voice agent about the connected wallet's committees.
Use the `committee-chain-giki` address above: Core's scam scanner flags the older `committee-chain.vercel.app` (false positive).
To run the app locally instead: `cd web && npm install && npm run build && npx next start -p 3000`, then open http://localhost:3000.

Pitch material (video script, judge Q&A, submission text) is in [`pitch/`](pitch/). Voice agent setup is in [`voice/README.md`](voice/README.md).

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
