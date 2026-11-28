# Team1 Hub project form (hub.team1.network/projects/new)

Everything entered in the form, field by field, so it can be pasted again.

**Project name:** Committee Chain
**Website:** https://committee-chain-giki.vercel.app
**Project stage:** Prototype
**Categories:** DeFi, Social
**Tech stack:** Solidity, TypeScript, React, Next.js, Node.js, Hardhat, wagmi, viem, Vapi, Express, Avalanche
**Code repository:** https://github.com/junaid2k530-web/committee-chain
**Deployed contract addresses (Fuji testnet):**
- CommitteeFactory: 0xf18ce81c29a5FC6FbAD021fC76A006EcbBe7AFc1
- MockUSDT: 0x774ebEaef056A513A2c1E2cC359802894466Ba51

**Demo and other links:**
- https://committee-chain-giki.vercel.app
- https://testnet.snowtrace.io/address/0xf93fa66d5Eb9E3fD5d01b734D12a9a1fB9e3fD52

**Demo video:** https://youtu.be/g_tnFbqPQIc

## Short description

```
An on-chain committee (BC / ROSCA) on Avalanche. A smart contract replaces the organizer: members lock collateral, pay each round, get the pot in a fixed order, and defaulters get slashed. Builds a credit history for the unbanked, with an Urdu voice agent.
```

## Full description

```
## The problem
Committees (BC / ROSCA) are how millions of people in Pakistan save money. A group pays a fixed amount every month and one member takes the whole pot each round. It works on trust, and it breaks on trust: the organizer can run off with the money, members stop paying after they've already got their payout, and there's no record of who's reliable. None of this counts as credit history, so people who've paid into committees for years still look "unbanked" to any lender.

## What we built
Committee Chain moves the organizer's job into a smart contract on Avalanche.

- **Join with collateral:** each member locks collateral when they join, so skipping a payment actually costs something.
- **Pay every round:** members pay a fixed contribution in a stablecoin before the round deadline.
- **Fixed payout order:** the contract pays the full pot to one member per round, in join order. Nobody can change the order or hold the money.
- **Slashing:** if someone misses a payment, their collateral is slashed to cover the pot, so the member whose turn it is still gets paid in full.
- **Reputation:** a factory contract keeps a record across all committees of completed committees vs missed payments for every wallet. That's a credit history people can carry with them.
- **Urdu voice agent:** most committee members aren't crypto users. They can call a voice agent and ask in Urdu things like "meri baari kab hai?" (when is my turn?) or "mera payment hua?" (did my payment go through?). The agent only reads from the chain. It never asks for keys and never moves money.

## What's on Avalanche
- Contracts (Committee, CommitteeFactory, test stablecoin) deployed on the Avalanche Fuji C-Chain testnet
- Web app reads and writes to the contracts through the user's wallet (Core / MetaMask)
- Voice agent reads live committee and reputation data from Fuji

## Roadmap
- Each committee network (a family, a market, a workplace) runs as its own Avalanche L1 with permissioned membership
- Real stablecoin support on mainnet
- Let microfinance lenders read the reputation record (with the user's permission) to offer small loans
```

## How it's made

```
## Smart contracts (Solidity, Hardhat)
- **Committee.sol:** one committee. Handles join (pulls collateral), leave (only before start), contribute (pulls the contribution before the deadline), and closeRound (anyone can call it after the deadline, or early once everyone has paid). On close it pays the pot to the member whose turn it is, and slashes collateral from anyone who didn't pay to cover the gap.
- **CommitteeFactory.sol:** creates new committees and stores the cross-committee reputation for every wallet (committees completed vs missed payments).
- **MockUSDT.sol:** a 6-decimal test stablecoin with a public faucet so anyone can try the demo.
- Tested with Hardhat (9 passing tests covering joining, payments, payouts, defaults and slashing), then deployed to the Avalanche Fuji C-Chain testnet and verified on Snowtrace.
- Events (Joined, Contributed, Slashed, PayoutSent, Completed and more) drive the live activity feed in the app.

## Web app (Next.js, TypeScript, wagmi, viem)
- Connect a Core or MetaMask wallet, get test tokens from the faucet, create or join a committee, and pay each round.
- Shows the live committee state from Fuji: current round, time left, who has paid, who gets the pot, and each member's collateral and reputation.
- Every transaction links to Snowtrace.

## Urdu voice agent (Vapi, Node.js, viem)
- A small Node/TypeScript server that Vapi calls as tools. It reads from Fuji with viem, read-only: no private keys and no transactions.
- Tools: get_my_status (my turn, rounds left, paid this round, collateral left), get_committee_status (round, time left, who gets paid) and get_reputation.
- Demo users are mapped from phone number to wallet address, so someone who's never used crypto can just call and ask in Urdu.

## The hacky part
The voice agent is deliberately read-only. Letting a phone call move money would mean holding users' keys, so we kept all payments in the user's own wallet and used voice only for the questions people actually ask the committee organizer.
```
