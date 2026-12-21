import { Keypair } from "@solana/web3.js";

function load(key: string): Keypair {
  const raw = localStorage.getItem(key);
  if (raw) {
    try {
      return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw)));
    } catch {}
  }
  const kp = Keypair.generate();
  localStorage.setItem(key, JSON.stringify(Array.from(kp.secretKey)));
  return kp;
}

export const loadBurner = () => load("linefi.burner");
export const loadGuest = () => load("linefi.guest");
export const hasGuest = () => !!localStorage.getItem("linefi.guest");
