# /voice — Urdu voice agent (Vapi) for Committee Chain

A small read-only server that Vapi calls as tools. It reads the committee contracts on Fuji with viem
(no private keys, no transactions) and returns one short Roman-Urdu sentence that the agent speaks in Urdu.

Tools:
| Tool | Answers |
|---|---|
| `get_my_status` | "meri baari kab hai?", "mera payment hua?", collateral, defaulted? |
| `get_committee_status` | current round, time left, how many paid, who gets this round's pot |
| `get_reputation` | committees completed vs missed payments (credit history) |

The caller's phone number comes from the call itself (`call.customer.number`), so nobody has to say their number.
Phone → wallet mapping lives in `users.json` (or `users.<NETWORK>.json`, which wins if it exists).

## Run
```
cd voice
npm install
cp .env.example .env        # NETWORK=fuji
npm start                   # http://localhost:3001
```
Test without Vapi:
```
curl "http://localhost:3001/health"
curl "http://localhost:3001/tools/get_my_status?phone=03000000001"
curl "http://localhost:3001/tools/get_committee_status"
curl "http://localhost:3001/tools/get_reputation?phone=03000000001"
```
Simulate exactly what Vapi sends:
```
curl -X POST http://localhost:3001/vapi -H "content-type: application/json" -d '{"message":{"type":"tool-calls","call":{"customer":{"number":"+923000000001"}},"toolCallList":[{"id":"t1","type":"function","function":{"name":"get_my_status","arguments":{}}}]}}'
```

## Rehearse locally (no Fuji needed)
```
npx hardhat node                                                  # repo root, terminal 1
npx hardhat run scripts/deploy.js --network localhost             # terminal 2
npx hardhat run scripts/simulate-local.js --network localhost     # A, B pay; C skips
NETWORK=localhost DEPLOYMENTS_DIR=../deployments npm start       # in /voice
STEP=close npx hardhat run scripts/simulate-local.js --network localhost   # close round -> C slashed
```

## Live deployment
Deployed on Vercel as its own project **committee-chain-voice** (root directory `voice`, Express preset, auto-deploys on push):
`https://committee-chain-voice.vercel.app` (`/health`, `/tools/<name>`, `/vapi`). Env: `DEFAULT_PHONE=03000000001`;
optionally `VAPI_SECRET` (must match the secret in `voice/.env` that create-assistant sends to Vapi).
The Vapi agent "Committee Chain - Urdu" points its tools at `https://committee-chain-voice.vercel.app/vapi`.
Fuji addresses, ABIs and `users.json` are bundled via JSON imports, so redeploy (push) after changing them.

## Connect to Vapi
1. Host the server: the Vercel project above, or locally with a tunnel (`cloudflared tunnel --url http://localhost:3001` or `ngrok http 3001`).
   Addresses/ABIs come from `voice/deployments/` (refresh with `npm run sync` in the repo root).
2. Put the 3 demo wallets + the phones you'll call from into `users.json`.
3. In `voice/.env`: `VAPI_API_KEY` (private key), `PUBLIC_URL` (the server's URL), optionally `VAPI_SECRET`.
4. `npm run create-assistant` → creates the assistant from `vapi/assistant.json`. Re-run with `VAPI_ASSISTANT_ID=...` to update it.
5. In the Vapi dashboard, test with "Talk", then attach the assistant to a phone number for the live call.

Voice/transcriber: `vapi/assistant.json` uses Azure `ur-PK-UzmaNeural` (TTS) and Azure `ur-IN` (STT; Vapi's Azure transcriber has no `ur-PK`).
If Vapi rejects either, swap the transcriber to `{"provider":"gladia","language":"ur"}` or the voice to an
ElevenLabs multilingual voice; the system prompt already tells the model to reply in Urdu script.

Safety: the agent never asks for keys/seed phrases/OTPs and the server has no signing ability at all.
