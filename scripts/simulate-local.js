// Local rehearsal of the demo on a hardhat node (NOT for Fuji).
//   terminal 1: npx hardhat node
//   terminal 2: npx hardhat run scripts/deploy.js --network localhost
//               npx hardhat run scripts/simulate-local.js --network localhost
// Accounts #1-#3 (A=Ali, B=Sara, C=Bilal) get mUSDT and join the demo committee; A and B pay round 1, C skips.
// Run again with STEP=close to fast-forward time and close the round (C gets slashed).
const { ethers, network } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  if (network.name !== "localhost") throw new Error("Use --network localhost");
  const dep = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "deployments", "localhost.json"), "utf8"));
  const [, a, b, c] = await ethers.getSigners();
  const token = await ethers.getContractAt("MockUSDT", dep.token);
  const committee = await ethers.getContractAt("Committee", dep.demoCommittee);
  const u = (n) => ethers.parseUnits(String(n), 6);

  if (process.env.STEP === "close") {
    const deadline = await committee.deadline();
    await network.provider.send("evm_setNextBlockTimestamp", [Number(deadline) + 1]);
    await (await committee.closeRound()).wait();
    console.log("Round closed. Current round is now", (await committee.currentRound()).toString());
    return;
  }

  for (const [label, s] of [["A", a], ["B", b], ["C", c]]) {
    await (await token.connect(s).faucet(u(10000))).wait();
    await (await token.connect(s).approve(dep.demoCommittee, ethers.MaxUint256)).wait();
    await (await committee.connect(s).join()).wait();
    console.log(`${label} ${s.address} joined`);
  }
  await (await committee.connect(a).contribute()).wait();
  await (await committee.connect(b).contribute()).wait();
  console.log("A and B paid round 1; C has not paid.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
