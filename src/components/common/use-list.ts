"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientResult } from "@/lib/client-api";

type Paged = { page: number };
type Filtered = { page: number; q: string };

/**
 * Loads a filtered, paged list from the backend. Typing in the search box is debounced; tabs, selects and
 * pages apply at once. A slow earlier request can never overwrite a newer one. `reload()` refreshes in place.
 */
export function useRemoteList<T extends Paged, F extends Filtered>(initial: T, load: (f: F) => Promise<ClientResult<T>>, filters: F, setFilters: (update: (f: F) => F) => void, failure: string) {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const first = useRef(true);
  const req = useRef(0);
  const latest = useRef(filters);
  latest.current = filters;

  const run = useCallback(
    async (f: F) => {
      const id = ++req.current;
      setLoading(true);
      const res = await load(f);
      if (id !== req.current) return;
      setLoading(false);
      if (res.ok) {
        setData(res.data);
        setError(null);
        if (res.data.page !== f.page) setFilters((cur) => ({ ...cur, page: res.data.page }));
      } else setError(res.data.error ?? failure);
    },
    [load, setFilters, failure],
  );

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => run(filters), filters.q ? 250 : 0);
    return () => clearTimeout(t);
  }, [filters, run]);

  const reload = useCallback(() => run(latest.current), [run]);
  return { data, setData, loading, error, reload };
}
