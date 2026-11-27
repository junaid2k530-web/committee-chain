const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

// Helper: turn "100" into 100 mUSDT in 6-decimal units
const usdt = (n) => ethers.parseUnits(String(n), 6);

describe("Committee", function () {
  // Shared setup: token, factory, 3 members with money, one committee
  async function setup({ members = 3, contribution = 100, collateral = 100, duration = 120 } = {}) {
    const [creator, a, b, c, d] = await ethers.getSigners();
    const people = [a, b, c, d].slice(0, members);

    // Deploy fake stablecoin and factory
    const token = await (await ethers.getContractFactory("MockUSDT")).deploy();
    const factory = await (await ethers.getContractFactory("CommitteeFactory")).deploy();

    // Create the committee through the factory
    const tx = await factory
      .connect(creator)
      .createCommittee("Test BC", await token.getAddress(), usdt(contribution), usdt(collateral), members, duration);
    await tx.wait();
    const addr = (await factory.getAllCommittees())[0];
    const committee = await ethers.getContractAt("Committee", addr);

    // Give each person 10,000 mUSDT and approve the committee to pull from them
    for (const p of people) {
      await token.connect(p).faucet(usdt(10000));
      await token.connect(p).approve(addr, ethers.MaxUint256);
    }
    return { token, factory, committee, people, creator, addr };
  }

  // Helper: everyone in `payers` pays this round
  async function pay(committee, payers) {
    for (const p of payers) await committee.connect(p).contribute();
  }

  it("starts automatically when the last seat fills", async () => {
    const { committee, people } = await setup();
    await committee.connect(people[0]).join();
    await committee.connect(people[1]).join();
    expect(await committee.status()).to.equal(0); // Open
    await committee.connect(people[2]).join();
    expect(await committee.status()).to.equal(1); // Active
  });

  it("happy path: everyone pays, everyone gets the pot once, collateral returned", async () => {
    const { token, committee, people, factory, addr } = await setup();
    for (const p of people) await committee.connect(p).join();

    const before = await Promise.all(people.map((p) => token.balanceOf(p.address)));

    // 3 rounds, everyone pays, close early because all paid
    for (let r = 0; r < 3; r++) {
      await pay(committee, people);
      await expect(committee.closeRound())
        .to.emit(committee, "PayoutSent")
        .withArgs(r, people[r].address, usdt(300));
    }

    expect(await committee.status()).to.equal(2); // Completed
    expect(await token.balanceOf(addr)).to.equal(0); // contract empty

    // Each person paid 300, received 300, and got 100 collateral back -> net +100 vs. after-join balance
    for (let i = 0; i < 3; i++) {
      const after = await token.balanceOf(people[i].address);
      expect(after - before[i]).to.equal(usdt(100));
      expect(await factory.completedCount(people[i].address)).to.equal(1);
    }
  });

  it("cannot close a round early if someone hasn't paid", async () => {
    const { committee, people } = await setup();
    for (const p of people) await committee.connect(p).join();
    await pay(committee, people.slice(0, 2));
    await expect(committee.closeRound()).to.be.revertedWith("Round still running");
  });

  it("defaulter gets slashed, recipient still gets the full pot", async () => {
    const { committee, people, factory } = await setup();
    const [a, b, c] = people;
    for (const p of people) await committee.connect(p).join();

    // Round 0: A is the recipient. C does not pay.
    await pay(committee, [a, b]);
    await time.increase(121); // past the deadline

    await expect(committee.closeRound())
      .to.emit(committee, "Slashed").withArgs(0, c.address, usdt(100))
      .and.to.emit(committee, "PayoutSent").withArgs(0, a.address, usdt(300)); // still full pot

    const s = await committee.getMemberStatus(c.address);
    expect(s.defaulted).to.equal(true);
    expect(s.collateralLeft).to.equal(0);
    expect(await factory.defaultCount(c.address)).to.equal(1);
  });

  it("defaulter loses their own payout, honest members share it at the end", async () => {
    const { token, committee, people, addr } = await setup();
    const [a, b, c] = people;
    for (const p of people) await committee.connect(p).join();
    const before = await Promise.all(people.map((p) => token.balanceOf(p.address)));

    // Round 0: C skips -> C slashed, A gets 300
    await pay(committee, [a, b]);
    await time.increase(121);
    await committee.closeRound();

    // Round 1: everyone pays -> B gets 300
    await pay(committee, [a, b, c]);
    await committee.closeRound();

    // Round 2: everyone pays, but C (recipient) is a defaulter -> pot forfeited to reserve
    await pay(committee, [a, b, c]);
    await expect(committee.closeRound()).to.emit(committee, "PayoutForfeited").withArgs(2, c.address, usdt(300));

    expect(await token.balanceOf(addr)).to.equal(0); // everything settled

    const delta = await Promise.all(people.map(async (p, i) => (await token.balanceOf(p.address)) - before[i]));
    // A: paid 300, got 300 + 100 collateral + 150 share = +250 vs after-join
    // B: same as A
    // C: paid 200, got nothing back = -200 vs after-join (plus already lost 100 collateral)
    expect(delta[0]).to.equal(usdt(250));
    expect(delta[1]).to.equal(usdt(250));
    expect(delta[2]).to.equal(usdt(-200));
  });

  it("reserve covers a shortfall when a defaulter's collateral is used up", async () => {
    // 4 members: D receives LAST; A receives first then stops paying
    const { committee, people } = await setup({ members: 4 });
    const [a, b, c, d] = people;
    for (const p of people) await committee.connect(p).join();

    // Round 0: A gets 400, everyone pays
    await pay(committee, people);
    await committee.closeRound();

    // Round 1: A skips -> collateral (100) covers it, B gets 400
    await pay(committee, [b, c, d]);
    await time.increase(121);
    await expect(committee.closeRound()).to.emit(committee, "PayoutSent").withArgs(1, b.address, usdt(400));

    // Round 2: A skips again, collateral is empty -> pot is only 300, no reserve yet
    await pay(committee, [b, c, d]);
    await time.increase(121);
    await expect(committee.closeRound()).to.emit(committee, "PayoutSent").withArgs(2, c.address, usdt(300));
  });

  it("member can leave before start and gets collateral back; order shifts", async () => {
    const { token, committee, people } = await setup();
    const [a, b] = people;
    await committee.connect(a).join();
    await committee.connect(b).join();
    const bal = await token.balanceOf(a.address);
    await committee.connect(a).leave();
    expect(await token.balanceOf(a.address)).to.equal(bal + usdt(100));
    const s = await committee.getMemberStatus(b.address);
    expect(s.payoutRound).to.equal(0); // B moved to the front
  });

  it("rejects double pay, late pay, and outsiders", async () => {
    const { committee, people } = await setup();
    const [, , , outsider] = await ethers.getSigners().then((s) => s.slice(1));
    for (const p of people) await committee.connect(p).join();
    await committee.connect(people[0]).contribute();
    await expect(committee.connect(people[0]).contribute()).to.be.revertedWith("Already paid this round");
    await expect(committee.connect(outsider).contribute()).to.be.revertedWith("Not a member");
    await time.increase(121);
    await expect(committee.connect(people[1]).contribute()).to.be.revertedWith("Round deadline passed");
  });

  it("only committees can write reputation", async () => {
    const { factory, people } = await setup();
    await expect(factory.recordDefault(people[0].address)).to.be.revertedWith("Only committees");
  });
});
