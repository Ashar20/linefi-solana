"use client";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Toast = { id: number; kind: "error" | "ok" | "info"; text: string; href?: string };
type Push = (kind: Toast["kind"], text: string, href?: string) => void;

const Ctx = createContext<Push>(() => {});
export const useToast = () => useContext(Ctx);

const TONE = { error: "var(--rose)", ok: "var(--mint)", info: "var(--sky)" };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback<Push>((kind, text, href) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, kind, text, href }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 7000 : 4500);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div style={{ position: "fixed", right: "1rem", bottom: "1rem", zIndex: 100, display: "grid", gap: "0.5rem", width: "min(92vw, 24rem)" }}>
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.kind === "error" ? "alert" : "status"}
            className="reveal"
            style={{ background: TONE[t.kind], color: "var(--parchment)", border: "1px solid var(--rule-strong)", borderRadius: "var(--radius)", padding: "0.75rem 1rem", fontSize: "var(--step--1)" }}
          >
            {t.text}
            {t.href && (
              <>
                {" "}
                <a href={t.href} target="_blank" rel="noreferrer">
                  view ↗
                </a>
              </>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
