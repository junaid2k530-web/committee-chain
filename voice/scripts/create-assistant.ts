// Creates (or updates) the Vapi assistant from vapi/assistant.json, pointing tools at PUBLIC_URL.
//   VAPI_API_KEY=... PUBLIC_URL=https://xxxx.ngrok-free.app npm run create-assistant
//   Add VAPI_ASSISTANT_ID=... to update an existing assistant instead of creating a new one.
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const key = process.env.VAPI_API_KEY;
const publicUrl = (process.env.PUBLIC_URL || "").replace(/\/$/, "");
if (!key || !publicUrl) {
  console.error("Set VAPI_API_KEY and PUBLIC_URL in voice/.env first.");
  process.exit(1);
}

const config = JSON.parse(
  fs.readFileSync(path.join(dir, "vapi", "assistant.json"), "utf8").replaceAll("{{PUBLIC_URL}}", publicUrl),
);
if (process.env.VAPI_SECRET) {
  for (const t of config.model.tools) t.server.secret = process.env.VAPI_SECRET;
}

const id = process.env.VAPI_ASSISTANT_ID;
const res = await fetch(`https://api.vapi.ai/assistant${id ? `/${id}` : ""}`, {
  method: id ? "PATCH" : "POST",
  headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
  body: JSON.stringify(config),
});
const body = await res.json();
if (!res.ok) {
  console.error("Vapi error", res.status, JSON.stringify(body, null, 2));
  process.exit(1);
}
console.log(`${id ? "Updated" : "Created"} assistant ${body.id}. Test it in the Vapi dashboard or attach it to a phone number.`);
