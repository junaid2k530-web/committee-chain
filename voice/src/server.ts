// Vapi tool server. Vapi POSTs tool calls to /vapi; we answer with short text it can speak.
import "dotenv/config";
import express, { type Request, type Response } from "express";
import { NETWORK, deployment } from "./chain.js";
import { TOOLS, type ToolArgs } from "./tools.js";

const app = express();
app.use(express.json({ limit: "1mb" }));

const SECRET = process.env.VAPI_SECRET || "";
const FALLBACK = "Maazrat, abhi blockchain se maloomat nahi mil saki. Thori dair baad dobara koshish karein.";

async function runTool(name: string, args: ToolArgs): Promise<string> {
  const fn = TOOLS[name];
  if (!fn) return `Unknown tool ${name}`;
  try {
    return await fn(args);
  } catch (e) {
    console.error(`[${name}]`, e);
    return FALLBACK;
  }
}

app.get("/health", (_req, res) => {
  res.json({ ok: true, network: NETWORK, factory: deployment.factory, demoCommittee: deployment.demoCommittee });
});

// Handy for curl testing: GET /tools/get_my_status?phone=03001234567
app.get("/tools/:name", async (req: Request<{ name: string }>, res: Response) => {
  const args: ToolArgs = { phone: req.query.phone as string | undefined, committee: req.query.committee as string | undefined };
  res.type("text/plain").send(await runTool(req.params.name, args));
});

// Vapi server URL endpoint
app.post("/vapi", async (req: Request, res: Response) => {
  if (SECRET && req.get("x-vapi-secret") !== SECRET) {
    res.status(401).json({ error: "bad secret" });
    return;
  }
  const message = req.body?.message ?? {};
  if (message.type !== "tool-calls") {
    // status-update, end-of-call-report, etc. — nothing to do
    res.json({});
    return;
  }

  // The caller's own number, so "meri baari kab hai?" works without asking for it
  const callerNumber: string | undefined = message.call?.customer?.number ?? message.customer?.number;
  // Calls started from our website carry the connected wallet (Vapi web SDK: variableValues / metadata)
  const overrides = message.call?.assistantOverrides ?? message.assistantOverrides ?? {};
  const callWallet: string | undefined =
    overrides.variableValues?.wallet || overrides.metadata?.wallet || message.call?.metadata?.wallet || undefined;
  const calls: any[] = message.toolCallList ?? message.toolCalls ?? [];

  const results = await Promise.all(
    calls.map(async (tc) => {
      const fnName: string = tc.function?.name ?? tc.name;
      let raw = tc.function?.arguments ?? tc.arguments ?? {};
      if (typeof raw === "string") {
        try {
          raw = JSON.parse(raw);
        } catch {
          raw = {};
        }
      }
      // Website calls: answer for the connected wallet. Phone calls: the caller's number.
      // Dashboard test calls have neither: fall back to DEFAULT_PHONE (a demo member) if set.
      const wallet = raw.wallet || callWallet || undefined;
      const args: ToolArgs = {
        wallet,
        phone: raw.phone || callerNumber || (wallet ? undefined : process.env.DEFAULT_PHONE) || undefined,
        committee: raw.committee || undefined,
      };
      const result = await runTool(fnName, args);
      console.log(`→ ${fnName}(${JSON.stringify(args)}) = ${result}`);
      return { toolCallId: tc.id, result };
    }),
  );
  res.json({ results });
});

// On Vercel the platform runs the exported app; locally (npm start) we listen on a port.
if (!process.env.VERCEL) {
  const port = Number(process.env.PORT || 3001);
  app.listen(port, () => {
    console.log(`Committee voice tools on http://localhost:${port}  (network: ${NETWORK})`);
    console.log(`  factory ${deployment.factory}  demo committee ${deployment.demoCommittee}`);
  });
}

export default app;
