// Stub for optional x402 payment packages pulled in by @coinbase/cdp-sdk (via wagmi's Base connector).
// This app never uses x402 payments; without this alias Turbopack fails on the missing optional deps.
export const toClientEvmSigner = () => {
  throw new Error("x402 is not available in this app");
};
const stub = {};
export default stub;
