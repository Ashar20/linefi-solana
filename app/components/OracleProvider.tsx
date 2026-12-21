"use client";
import { createContext, useContext, type ReactNode, type RefObject } from "react";
import { useOracle, type Sample } from "@/hooks/useOracle";

type Ctx = { price: number | null; samples: RefObject<Sample[]> };
const OracleCtx = createContext<Ctx>({ price: null, samples: { current: [] } });
export const useOraclePrice = () => useContext(OracleCtx);

export function OracleProvider({ children }: { children: ReactNode }) {
  const value = useOracle();
  return <OracleCtx.Provider value={value}>{children}</OracleCtx.Provider>;
}
