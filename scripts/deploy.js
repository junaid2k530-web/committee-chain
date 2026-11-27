// Deploys MockUSDT + CommitteeFactory, then creates one demo committee.
// Run: npx hardhat run scripts/deploy.js --network fuji
const hre = require("hardhat");
const { ethers, network } = hre;
const fs = require("fs");
const path = require("path");

async function main() {
  // The wallet from PRIVATE_KEY in .env
  const [deployer] = await ethers.getSigners();
  console.log("Network:", network.name);
  console.log("Deployer:", deployer.address);
  console.log("AVAX balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)));

  // Block before anything is deployed: the web app scans events from here (public RPCs limit log ranges)
  const startBlock = await ethers.provider.getBlockNumber();

  // 1. Fake stablecoin for the demo
  const token = await (await ethers.getContractFactory("MockUSDT")).deploy();
  await token.waitForDeployment();
  const tokenAddr = await token.getAddress();
  console.log("MockUSDT:", tokenAddr);

  // 2. Factory (creates committees + stores reputation)
  const factory = await (await ethers.getContractFactory("CommitteeFactory")).deploy();
  await factory.waitForDeployment();
  const factoryAddr = await factory.getAddress();
  console.log("CommitteeFactory:", factoryAddr);

  // 3. One demo committee: 3 members, 100 mUSDT per round, 100 collateral.
  //    Short rounds so the "C skips -> slashed" moment fits in a 3-minute live demo.
  //    90s leaves time for A and B to approve + pay; the contract minimum is 60s.
  //    Override with DEMO_ROUND_SECONDS=60 in .env if you want it faster.
  const roundSeconds = Number(process.env.DEMO_ROUND_SECONDS || 90);
  console.log("Demo round length:", roundSeconds, "seconds");
  const tx = await factory.createCommittee(
    "GIKI Demo Committee",
    tokenAddr,
    ethers.parseUnits("100", 6),
    ethers.parseUnits("100", 6),
    3,
    roundSeconds
  );
  await tx.wait();
  const committeeAddr = (await factory.getAllCommittees())[0];
  console.log("Demo Committee:", committeeAddr);

  // Save addresses so the frontend and voice agent can read them
  const out = { network: network.name, chainId: Number(network.config.chainId || 31337), token: tokenAddr, factory: factoryAddr, demoCommittee: committeeAddr, startBlock };
  fs.mkdirSync(path.join(__dirname, "..", "deployments"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "deployments", `${network.name}.json`), JSON.stringify(out, null, 2));
  console.log("Saved to deployments/" + network.name + ".json");

  // Export ABIs so the web app and voice backend can talk to the contracts
  const abiDir = path.join(__dirname, "..", "deployments", "abi");
  fs.mkdirSync(abiDir, { recursive: true });
  for (const name of ["Committee", "CommitteeFactory", "MockUSDT"]) {
    const art = await hre.artifacts.readArtifact(name);
    fs.writeFileSync(path.join(abiDir, `${name}.json`), JSON.stringify(art.abi, null, 2));
  }
  console.log("ABIs saved to deployments/abi/");

  // Copy into web/ and voice/ so each app has its own copy (Vercel/Render only upload that folder)
  require("./sync-deployments").sync();

  if (network.name === "fuji") {
    console.log("\nView on explorer:");
    console.log("https://testnet.snowtrace.io/address/" + factoryAddr);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
