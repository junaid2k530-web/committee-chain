# Committee Chain: submission text

Copy the parts the submission form asks for. Facts here match what is live on Fuji as of Nov 28, 2026.

## One line
A committee (BC) where nobody can run off with the pot: a smart contract on Avalanche holds the money, enforces the rules, and keeps a payment record that works like a credit history.

## Problem
Committees are how a lot of people in Pakistan save without a bank. Everyone pays the same amount each month and one person takes the whole pot in turn. The whole thing runs on trust in one organiser who holds the cash. In 2022 a Karachi organiser was reported to have disappeared with around Rs 420 million from hundreds of members, mostly women. Even with an honest organiser, a member can take the pot early and stop paying. And years of paying on time leave no record a bank can see.

## Solution
Committee Chain replaces the organiser with a smart contract on Avalanche C-Chain.
- Members lock a deposit when they join. Payout order is the join order and is public.
- Every round each member pays before the deadline. Anyone can close the round after it.
- If someone misses a payment, the contract takes it from their deposit, so the person due the pot still gets the full amount. The defaulter loses their own payout and the miss is recorded.
- At the end, members who paid every round get their deposit back plus an equal share of what defaulters forfeited.
- A factory contract keeps a reputation record per wallet across every committee: committees completed vs payments missed.
- An Urdu voice agent (Vapi) lets members who will never open a crypto app call and ask "meri baari kab hai?" or "mera record kaisa hai?". It reads the answer from the same contracts and can't move money.

## What is built and working
- Three contracts (MockUSDT, CommitteeFactory, Committee), 9 passing tests, deployed on Fuji. MockUSDT and CommitteeFactory are verified.
- A full three-round committee ran on Fuji with three wallets: C skipped round 1 and was slashed while A still got 300; in round 3, B (already paid out) and C both skipped and were slashed. The member who paid every round (A) put in 500 and got 900 back. B ended 100 down and C 300 down.
- Web app (Next.js, wagmi, RainbowKit) live on Vercel, with an "Ask in Urdu" button that starts a voice call for the connected wallet.
- Voice agent: Vapi assistant with Urdu system prompt, Azure Urdu voice, and three read-only tools served by a small Express + viem server, also on Vercel.

## How we use Avalanche
Contracts on Fuji C-Chain, paid in a test stablecoin with 6 decimals. Fees are a fraction of a cent and transactions confirm in about two seconds, which matters for small monthly payments. Roadmap: a large committee network could run on its own Avalanche L1.

## What makes it different
Digital committee apps already exist (Oraan in Pakistan, MoneyFellows in Egypt), but the company holds the money, so you still have to trust someone. Other on-chain savings-circle projects exist on several chains. Committee Chain adds:
1. An Urdu voice agent for people who won't use a crypto app.
2. A reputation record that follows a wallet across committees.
3. Deposit and slashing rules that we showed working end to end on-chain.
4. No interest is charged or earned. It keeps the structure of a traditional committee.

## Known limitations
- Testnet only, with a test stablecoin. No audit yet.
- The contract can't tell an accident from cheating; one late payment counts as a default. Next: a grace period with a small late fee.
- Reputation is tied to a wallet, and anyone can make a new wallet. Next: link it to a verified phone number or ID.
- The voice agent can answer questions but can't take payments.
- Core wallet's scam scanner flagged our first Vercel address (a false positive), so the app is served at committee-chain-giki.vercel.app.

## Links
- Live app: https://committee-chain-giki.vercel.app
- Code: https://github.com/junaid2k530-web/committee-chain
- CommitteeFactory: https://testnet.snowtrace.io/address/0xf18ce81c29a5FC6FbAD021fC76A006EcbBe7AFc1
- MockUSDT: https://testnet.snowtrace.io/address/0x774ebEaef056A513A2c1E2cC359802894466Ba51
- Full demo committee (all 3 rounds): https://testnet.snowtrace.io/address/0xf93fa66d5Eb9E3fD5d01b734D12a9a1fB9e3fD52
- Demo video: https://youtu.be/g_tnFbqPQIc
- Team: [add names]
