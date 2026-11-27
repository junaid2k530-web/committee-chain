"use client";

import "@rainbow-me/rainbowkit/styles.css";
import { RainbowKitProvider, connectorsForWallets, lightTheme } from "@rainbow-me/rainbowkit";
import {
  coreWallet,
  injectedWallet,
  metaMaskWallet,
  rabbyWallet,
  walletConnectWallet,
} from "@rainbow-me/rainbowkit/wallets";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { createConfig, http, WagmiProvider } from "wagmi";
import { avalancheFuji, hardhat } from "viem/chains";
import { chain } from "@/lib/contracts";
import { TxProvider } from "@/components/TxProvider";

// WalletConnect needs a project id for mobile QR wallets; browser wallets work without a real one.
const projectId = process.env.NEXT_PUBLIC_WC_PROJECT_ID || "committee-chain-demo";

const connectors = connectorsForWallets(
  [
    { groupName: "Recommended", wallets: [coreWallet, metaMaskWallet, rabbyWallet, injectedWallet] },
    ...(process.env.NEXT_PUBLIC_WC_PROJECT_ID
      ? [{ groupName: "Mobile", wallets: [walletConnectWallet] }]
      : []),
  ],
  { appName: "Committee Chain", projectId },
);

const config = createConfig({
  chains: [chain],
  connectors,
  transports: { [avalancheFuji.id]: http(), [hardhat.id]: http() },
  ssr: true,
});

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider
          initialChain={chain}
          theme={lightTheme({
            accentColor: "#1F6B52",
            accentColorForeground: "#FFFFFF",
            borderRadius: "medium",
            fontStack: "system",
          })}
        >
          <TxProvider>{children}</TxProvider>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
