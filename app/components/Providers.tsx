"use client";
import "@/lib/polyfill";
import type { ReactNode } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { RPC } from "@/lib/config";
import { ToastProvider } from "./Toasts";
import { PlayerProvider } from "./PlayerProvider";
import { OracleProvider } from "./OracleProvider";
import "@solana/wallet-adapter-react-ui/styles.css";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ConnectionProvider endpoint={RPC}>
      <WalletProvider wallets={[]} autoConnect>
        <WalletModalProvider>
          <ToastProvider>
            <PlayerProvider>
              <OracleProvider>{children}</OracleProvider>
            </PlayerProvider>
          </ToastProvider>
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
