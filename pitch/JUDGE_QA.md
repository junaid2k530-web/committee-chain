# Hard questions and honest answers

**1. Oraan and MoneyFellows already digitise committees. Why yours?**
They are good products with real users, and they prove people want digital committees. But the company holds everyone's money, so members still trust a middleman. In ours, nobody holds the money; the contract does, and the rules are public. The payment record also belongs to the member's wallet, not to one company. They are ahead on real users, rupees and identity checks. We are a working prototype aimed at the trust problem they can't remove.

**2. What if someone takes the pot early and then stops paying?**
That is the dangerous case. The deposit is a setting each committee chooses. If it covers every payment left after your turn (200 in a 3-member, 100-a-round committee), the honest members are fully covered. Our demo showed it: B took the round-2 pot and then skipped round 3, and A still came out ahead. The trade-off is that joining needs more money up front.

**3. Why a blockchain? A normal database could do this.**
A database still needs someone to run it and hold the money, and that someone can change the rules or disappear. Here the contract holds the funds, there is no admin or withdraw function, and anyone can check every payment on Snowtrace. The reputation record is also public, so any future committee can read it without asking us.

**4. The unbanked don't have crypto wallets. How do they use this?**
Honestly, this is the hardest part and it isn't solved yet. The voice agent removes the need to use a crypto app to check your status. Next steps would be wallets tied to a phone number and cash in and out through local mobile-money partners. We'd rather say that than pretend it's done.

**5. One late payment ruins someone's record. Isn't that unfair?**
Right now it is strict, like a bank's due date. Real committees would use monthly rounds, so missing by accident is less likely than in a 5-minute demo. Next we'd add a grace period with a small late fee, and record "late" separately from "missed".

**6. Can't a defaulter just make a new wallet?**
Yes, today they can, and their record starts fresh. The fix is linking the record to a verified phone number or ID, which also helps with regulation.

**7. Is the payout order fair?**
It's the join order, fixed and public. We chose that on purpose, because randomness on a blockchain without a proper random source can be rigged. Future versions could order by reputation.

**8. Is there interest involved?**
No. Nobody earns or pays interest; it's the same structure as a traditional committee. Some other on-chain savings projects add yield, which we deliberately left out.

**9. Why Avalanche?**
Fees are a fraction of a cent and transactions confirm in about two seconds, which matters when people pay small amounts every month. It runs standard Solidity, and a large committee network could later run on its own Avalanche L1.
