import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Pitch",
  description: "LineFi pitch: draw the next 60 seconds of SOL, scored every second on a MagicBlock Ephemeral Rollup.",
};

export default function PitchLayout({ children }: { children: ReactNode }) {
  return children;
}
