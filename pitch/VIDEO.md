# Demo video: edit plan and voiceover

Raw recording: `C:\Users\HP\Videos\CommitteeChain\demo-raw.mp4` (15:08). Committee shown: "Committee demo", 100 a round, 200 deposit, 3 members, 5-minute rounds (on Fuji at 0xf93fa66d5Eb9E3fD5d01b734D12a9a1fB9e3fD52).

## Cuts (times in the original video, about ±10 s, check by eye)

| Original time | Do | On screen |
|---|---|---|
| 0:00–0:20 | Keep | intro |
| 0:20–1:30 | Delete | idle home page |
| 1:30–2:00 | Keep | committee created |
| 2:00–6:40 | Speed 4× | joins, round starts, A and B pay, C doesn't |
| 6:40–7:20 | Delete | waiting for the clock |
| 7:20–8:15 | Keep | close round 1: C slashed, A gets 300 |
| 8:15–8:35 | Delete | account switching |
| 8:35–8:55 | Keep | activity feed showing C's missed payment |
| 8:55–14:20 | Delete | rounds 2 and 3 |
| 14:20–15:08 | Keep | final results |

Clipchamp: import the file, drag it to the timeline, press S at each cut time (0:20, 1:30, 2:00, 6:40, 7:20, 8:15, 8:35, 8:55, 14:20), then delete or speed up each piece. Add the voice clip at the end if ready. Export 1080p.

## Voiceover

**Problem (over the intro or home page)**
"Almost everyone in Pakistan knows what a committee is. A group of people put in the same amount every month, and each month one person takes the whole pot. It's how a lot of people save when they don't use a bank. But it runs on trust in one person. The organiser holds everyone's money. In 2022 a committee organiser in Karachi was reported to have disappeared with around 420 million rupees, most of it from women. There's also no record of any of this. You can pay on time for ten years and a bank will never know."

**Idea**
"Committee Chain replaces the organiser with a smart contract on Avalanche. The contract holds the money and follows the same rules for everyone. Nobody can take money out of it, including us. We didn't build any admin or withdraw function, and the code is public on Snowtrace."

**Creating and joining**
"I'm creating a committee with three members. Each member pays 100 every round. To join, you also lock a deposit of 200 once. That covers every payment you'd still owe after your own turn, and you get it back at the end if you pay every round. In real life a round would be a month. For this demo it's five minutes. Member A joins first, so A gets the pot in round one. B joins second and C joins last. When the last seat fills, round one starts automatically."

**Paying**
"A pays. B pays. C doesn't. In a normal committee this is where the trouble starts. A is waiting for the money and someone has to go and chase C."

**Closing round 1**
"The deadline has passed, so C can't pay any more. Anyone can close the round now. The contract sees that C didn't pay. It takes C's 100 from the deposit C locked when joining, and A gets the full 300 on time. Nobody had to chase anyone. C is now marked as a defaulter, and that missed payment is saved on the blockchain against C's wallet. For people with no bank history, a clean record here works like a credit history."

**Jump to the end**
"I'll skip ahead to the end. In round two everyone paid and B got the 300. In round three, B had already been paid and stopped paying, and C missed again. Both deposits covered it. At the end, A, the only one who paid every round, got the deposit back plus what B and C lost. A put in 500 and got 900 back. B lost 100, and C lost 300."

**Voice agent (only if the clip is ready)**
"A lot of committee members will never open a crypto website, so they can just call and ask in Urdu. The agent reads the answer from the same contract. It can only read. It never asks for keys and it can't move money."

**Where it can still fail**
"This is a working prototype, so here's where it can still go wrong. The contract can't tell an accident from cheating, so one late payment counts as a default. The fix is a grace period with a small late fee. The record belongs to a wallet, and anyone can make a new wallet, so a real version would link it to a verified phone number or ID. And right now it runs on Avalanche's Fuji testnet with test dollars. That's Committee Chain: a committee where nobody can run off with the pot. Thank you."
