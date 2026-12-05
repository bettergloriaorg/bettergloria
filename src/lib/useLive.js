import { useEffect, useState } from "react";

// Runs an async loader once and reports { status: "loading" | "ready" |
// "error", data }. Pass a loader that caches its promise (see weather.js) so
// several components can share one network request.
export function useLive(load) {
  const [state, setState] = useState({ status: "loading", data: null });
  useEffect(() => {
    let cancelled = false;
    load()
      .then((data) => !cancelled && setState({ status: "ready", data }))
      .catch(() => !cancelled && setState({ status: "error", data: null }));
    return () => {
      cancelled = true;
    };
  }, [load]);
  return state;
}
