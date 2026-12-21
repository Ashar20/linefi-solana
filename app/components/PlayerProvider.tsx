"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import type { Keypair, Transaction } from "@solana/web3.js";
import { base, type Player } from "@/lib/chain";
import { hasGuest, loadGuest } from "@/lib/keys";
import { txUrl } from "@/lib/explorer";
import { useToast } from "./Toasts";

type Mode = "wallet" | "guest" | null;
type Ctx = {
  mode: Mode;
  player: Player | null;
  balance: number | null;
  funding: boolean;
  startGuest: () => Promise<void>;
  exitGuest: () => void;
  refreshBalance: () => void;
};

const PlayerCtx = createContext<Ctx | null>(null);
export const usePlayer = () => useContext(PlayerCtx)!;

export function PlayerProvider({ children }: { children: ReactNode }) {
  const wallet = useWallet();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>(null);
  const [guest, setGuest] = useState<Keypair | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [funding, setFunding] = useState(false);

  useEffect(() => {
    if (wallet.connected) {
      localStorage.removeItem("linefi.mode");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- syncs from localStorage / chain
      setMode("wallet");
    }
    else if (localStorage.getItem("linefi.mode") === "guest" && hasGuest()) {
      setGuest(loadGuest());
      setMode("guest");
    } else setMode((m) => (m === "wallet" ? null : m));
  }, [wallet.connected]);

  const { publicKey, signTransaction } = wallet;
  const player = useMemo<Player | null>(() => {
    if (mode === "guest" && guest)
      return {
        publicKey: guest.publicKey,
        signTransaction: async <T extends Transaction>(tx: T) => {
          tx.partialSign(guest);
          return tx;
        },
      };
    if (mode === "wallet" && publicKey && signTransaction) return { publicKey, signTransaction };
    return null;
  }, [mode, guest, publicKey, signTransaction]);

  const refreshBalance = useCallback(() => {
    if (!player) return setBalance(null);
    base.getBalance(player.publicKey).then(setBalance).catch(() => {});
  }, [player]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncs from localStorage / chain
    refreshBalance();
    const i = setInterval(refreshBalance, 6000);
    return () => clearInterval(i);
  }, [refreshBalance]);

  const startGuest = useCallback(async () => {
    const kp = loadGuest();
    localStorage.setItem("linefi.mode", "guest");
    if (wallet.connected) await wallet.disconnect().catch(() => {});
    setGuest(kp);
    setMode("guest");
    setFunding(true);
    try {
      const res = await fetch("/api/faucet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: kp.publicKey.toBase58() }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Faucet failed");
      if (body.signature) toast("ok", "Guest wallet funded with 0.05 devnet SOL", txUrl(body.signature, "base"));
      const bal = await base.getBalance(kp.publicKey);
      setBalance(bal);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Faucet failed");
    } finally {
      setFunding(false);
    }
  }, [wallet, toast]);

  const exitGuest = useCallback(() => {
    localStorage.removeItem("linefi.mode");
    setMode(null);
  }, []);

  const value = useMemo(
    () => ({ mode, player, balance, funding, startGuest, exitGuest, refreshBalance }),
    [mode, player, balance, funding, startGuest, exitGuest, refreshBalance],
  );
  return <PlayerCtx.Provider value={value}>{children}</PlayerCtx.Provider>;
}
