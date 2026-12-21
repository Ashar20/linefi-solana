"use client";
import { useEffect, useState } from "react";
import { wildOutcome, type Position } from "@/lib/chain";
import styles from "./Game.module.css";

/** A big banner the moment the VRF-picked Wild Second is scored. */
export function WildBanner({ pos }: { pos: Position | null }) {
  const outcome = pos ? wildOutcome(pos) : undefined;
  const key = pos && pos.status <= 3 && outcome !== undefined ? `${pos.startTs}-${pos.wild}` : null;
  const [shown, setShown] = useState<string | null>(null);

  useEffect(() => {
    if (!key) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot banner per round
    setShown(key);
    const t = setTimeout(() => setShown(null), 4200);
    return () => clearTimeout(t);
  }, [key]);

  if (!key || shown !== key) return null;
  const tone = outcome ? "hit" : outcome === false ? "miss" : "flat";
  return (
    <div className={styles.wildBanner} data-tone={tone} role="status">
      <span className={styles.wildKicker}>Wild Second #{pos!.wild}</span>
      <strong>{outcome ? "HIT ×5" : outcome === false ? "MISS ×5" : "FLAT · not counted"}</strong>
    </div>
  );
}
