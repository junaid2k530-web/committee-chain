// Deploy to Fuji with your browser wallet (Core / MetaMask) — no private key needed.
// Uses the exact bytecode Hardhat compiled, so `npx hardhat verify` still works afterwards.
//   npm run deploy:browser   -> open http://localhost:8547 in the browser that has your wallet
// When the page finishes it POSTs the addresses back here and we write deployments/fuji.json + ABIs,
// exactly like scripts/deploy.js does.
const http = require("http");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const PORT = Number(process.env.PORT || 8547);
const art = (name) =>
  JSON.parse(fs.readFileSync(path.join(root, "artifacts", "contracts", `${name}.sol`, `${name}.json`), "utf8"));

const contracts = {};
for (const name of ["MockUSDT", "CommitteeFactory", "Committee"]) {
  const a = art(name);
  contracts[name] = { abi: a.abi, bytecode: a.bytecode };
}

const isAddr = (s) => typeof s === "string" && /^0x[0-9a-fA-F]{40}$/.test(s);

const server = http.createServer((req, res) => {
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    return res.end(fs.readFileSync(path.join(__dirname, "browser-deploy.html")));
  }
  if (req.method === "GET" && req.url === "/ethers.js") {
    res.writeHead(200, { "content-type": "text/javascript" });
    return res.end(fs.readFileSync(path.join(root, "node_modules", "ethers", "dist", "ethers.umd.min.js")));
  }
  // Opens Remix with the flattened contracts preloaded (npx hardhat flatten ... > scripts/CommitteeChain.flat.sol)
  if (req.method === "GET" && req.url === "/remix") {
    const flat = path.join(__dirname, "CommitteeChain.flat.sol");
    if (!fs.existsSync(flat)) {
      res.writeHead(404);
      return res.end("Run: npx hardhat flatten contracts/MockUSDT.sol contracts/CommitteeFactory.sol > scripts/CommitteeChain.flat.sol");
    }
    const b64 = Buffer.from(fs.readFileSync(flat, "utf8")).toString("base64");
    const url =
      "https://remix.ethereum.org/#optimize=true&runs=200&version=soljson-v0.8.24+commit.e11b9ed9.js&language=Solidity&code=" +
      encodeURIComponent(b64);
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    return res.end(`<!doctype html><meta charset="utf-8"><title>Opening Remix</title><script>location.replace(${JSON.stringify(url)})</script>`);
  }
  if (req.method === "GET" && req.url === "/contracts.json") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify(contracts));
  }
  if (req.method === "POST" && req.url === "/save") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      try {
        const d = JSON.parse(body);
        if (![d.token, d.factory, d.demoCommittee].every(isAddr)) throw new Error("bad addresses");
        const out = { network: "fuji", chainId: 43113, token: d.token, factory: d.factory, demoCommittee: d.demoCommittee };
        if (Number.isInteger(d.startBlock)) out.startBlock = d.startBlock;
        const depDir = path.join(root, "deployments");
        fs.mkdirSync(path.join(depDir, "abi"), { recursive: true });
        fs.writeFileSync(path.join(depDir, "fuji.json"), JSON.stringify(out, null, 2));
        for (const name of ["Committee", "CommitteeFactory", "MockUSDT"]) {
          fs.writeFileSync(path.join(depDir, "abi", `${name}.json`), JSON.stringify(contracts[name].abi, null, 2));
        }
        console.log("\nSaved deployments/fuji.json:\n" + JSON.stringify(out, null, 2));
        console.log("Deployer:", d.deployer);
        require("./sync-deployments").sync(); // copy into web/ and voice/
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      } catch (e) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: String(e.message || e) }));
      }
    });
    return;
  }
  res.writeHead(404);
  res.end("not found");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Open http://localhost:${PORT} in the browser that has your Core / MetaMask wallet.`);
});
