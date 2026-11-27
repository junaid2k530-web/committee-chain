// Copies deployments/ (addresses + ABIs) into web/deployments and voice/deployments.
// Why: Vercel/Render only upload the app's own folder, so ../deployments would be missing there.
// Runs automatically at the end of deploy.js. Run it by hand with: npm run sync
// (e.g. after creating the web/ or voice/ app, or after pulling a new deployment).
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const src = path.join(root, "deployments");

function sync() {
  if (!fs.existsSync(src)) {
    console.log("No deployments/ folder yet. Run `npm run deploy` first.");
    return;
  }
  for (const app of ["web", "voice"]) {
    const appDir = path.join(root, app);
    // Only copy into apps that exist, so create-next-app etc. still get an empty folder
    if (!fs.existsSync(appDir)) {
      console.log(`Skipped ${app}/ (folder does not exist yet; run \`npm run sync\` after creating it)`);
      continue;
    }
    const dest = path.join(appDir, "deployments");
    fs.rmSync(dest, { recursive: true, force: true });
    fs.cpSync(src, dest, { recursive: true });

    // networks.json = every real network in one file ({ fuji: {...}, localhost: {...} }),
    // so apps can import one file that always exists. "hardhat" is a throwaway in-process chain, skip it.
    const networks = {};
    for (const f of fs.readdirSync(src)) {
      if (!f.endsWith(".json") || f === "hardhat.json" || f === "networks.json") continue;
      networks[f.replace(/\.json$/, "")] = JSON.parse(fs.readFileSync(path.join(src, f), "utf8"));
    }
    fs.writeFileSync(path.join(dest, "networks.json"), JSON.stringify(networks, null, 2));
    console.log(`Copied deployments/ -> ${app}/deployments/`);
  }
}

if (require.main === module) sync();
module.exports = { sync };
