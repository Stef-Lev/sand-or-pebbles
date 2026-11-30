"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "../lib/client.mjs";

export function useBeaches(path) {
  const [state, setState] = useState({ data: null, loading: true, error: "" });

  useEffect(() => {
    const controller = new AbortController();
    setState({ data: null, loading: true, error: "" });
    apiRequest(path, { signal: controller.signal }).then(
      (data) => setState({ data, loading: false, error: "" }),
      (error) => {
        if (error.name !== "AbortError") {
          setState({ data: null, loading: false, error });
        }
      },
    );
    return () => controller.abort();
  }, [path]);

  return state;
}
