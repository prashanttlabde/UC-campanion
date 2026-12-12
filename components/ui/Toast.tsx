"use client";
import { createContext, useCallback, useContext, useState } from "react";

type Ctx = { toast: (message: string) => void };
const ToastContext = createContext<Ctx>({ toast: () => {} });

export function useToast(): Ctx {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const toast = useCallback((m: string) => {
    setMessage(m);
    window.setTimeout(() => setMessage(null), 3000);
  }, []);
  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4"
      >
        {message ? (
          <div className="rounded-card bg-ink px-4 py-3 text-base font-semibold text-white shadow-lg">
            {message}
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}
