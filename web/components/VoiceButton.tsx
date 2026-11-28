"use client";

// "Ask in Urdu": starts a browser voice call with the Committee Chain Vapi agent.
// The connected wallet is passed into the call, so the agent answers about *your* committees.
// Hidden unless NEXT_PUBLIC_VAPI_PUBLIC_KEY is set (Vapi dashboard -> API Keys -> Public Key; it is meant for browsers).
import { useEffect, useRef, useState } from "react";
import { useAccount } from "wagmi";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY;
const ASSISTANT_ID = process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID || "3a551942-1245-4cdc-aa1f-aeb30cbd8732";

type CallState = "idle" | "connecting" | "listening" | "speaking";
type VapiClient = {
  start: (assistant: string, overrides?: Record<string, unknown>) => Promise<unknown>;
  stop: () => void;
  on: (event: string, cb: (...args: unknown[]) => void) => void;
};

export function VoiceButton() {
  const { address } = useAccount();
  const vapi = useRef<VapiClient | null>(null);
  const [state, setState] = useState<CallState>("idle");
  const [error, setError] = useState<string>();

  useEffect(() => () => vapi.current?.stop(), []);

  if (!PUBLIC_KEY) return null;

  async function start() {
    setError(undefined);
    setState("connecting");
    try {
      if (!vapi.current) {
        // Loaded on first click only: the SDK is browser-only and fairly large
        const { default: Vapi } = await import("@vapi-ai/web");
        const client = new Vapi(PUBLIC_KEY!) as unknown as VapiClient;
        client.on("call-start", () => setState("listening"));
        client.on("call-end", () => setState("idle"));
        client.on("speech-start", () => setState("speaking"));
        client.on("speech-end", () => setState("listening"));
        client.on("error", (e) => {
          console.error("[vapi]", e);
          setError("Call failed. Allow the microphone and try again.");
          setState("idle");
        });
        vapi.current = client;
      }
      const wallet = address ?? "";
      await vapi.current.start(ASSISTANT_ID, { variableValues: { wallet }, metadata: { wallet } });
    } catch (e) {
      console.error("[vapi]", e);
      setError("Couldn't start the call. Allow the microphone and try again.");
      setState("idle");
    }
  }

  function stop() {
    vapi.current?.stop();
    setState("idle");
  }

  const active = state !== "idle";
  const label =
    state === "connecting" ? "Connecting…" : state === "speaking" ? "Speaking… tap to end" : state === "listening" ? "Listening… tap to end" : "Ask in Urdu";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={active ? stop : start}
        disabled={state === "connecting"}
        title={address ? "Talk to the Urdu voice agent about your committee" : "Connect your wallet first so the agent knows which committee is yours"}
        className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3 text-sm font-semibold transition-colors ${
          active ? "border-leaf bg-leaf text-white" : "border-line bg-surface text-ink hover:border-ink/40"
        }`}
      >
        <span
          aria-hidden
          className={`inline-block h-2.5 w-2.5 rounded-full ${active ? "bg-white" : "bg-leaf"} ${state === "speaking" || state === "listening" ? "animate-pulse" : ""}`}
        />
        <span>{label}</span>
        {!active && (
          <span lang="ur" dir="rtl" className="hidden font-urdu text-xs font-normal text-leaf sm:inline">
            اردو
          </span>
        )}
      </button>
      {error && <p className="absolute right-0 top-full mt-1 w-64 text-right text-xs text-slash">{error}</p>}
    </div>
  );
}
