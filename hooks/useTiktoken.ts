"use client";
import { useEffect, useRef, useState, useCallback } from "react";

interface TiktokenInstance {
  encode: (text: string) => number[];
}

export interface UseTiktokenReturn {
  ready: boolean;
  countTokens: (text: string) => number;
  error: string | null;
}

export function useTiktoken(): UseTiktokenReturn {
  const encRef = useRef<TiktokenInstance | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [{ Tiktoken }, cl100k] = await Promise.all([
          import("js-tiktoken/lite"),
          import("js-tiktoken/ranks/cl100k_base"),
        ]);
        if (cancelled) return;
        // Tiktoken constructor takes the ranks object directly
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        encRef.current = new Tiktoken(cl100k as any) as unknown as TiktokenInstance;
        setReady(true);
      } catch (e) {
        if (!cancelled) setError(String(e));
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const countTokens = useCallback((text: string): number => {
    if (!encRef.current) {
      return Math.ceil(text.length / 4);
    }
    return encRef.current.encode(text).length;
  }, []);

  return { ready, countTokens, error };
}
