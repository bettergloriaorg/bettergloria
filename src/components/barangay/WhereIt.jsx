// The "Where it is" figure. Shows the drawn locator map first, and swaps in the
// interactive street map (WhereMap) when this section scrolls near. If the
// interactive map cannot start, the drawn map stays.

import { Suspense, lazy, useEffect, useRef, useState } from "react";
import LocatorMap from "./LocatorMap.jsx";
import { useMark, useT } from "../../lib/I18n.jsx";
import { fill } from "../../lib/i18n.js";

const WhereMap = lazy(() => import("./WhereMap.jsx"));

export default function WhereIt({ barangay, others }) {
  const t = useT();
  const mark = useMark();
  const [failed, setFailed] = useState(false);
  const [near, setNear] = useState(false);
  const holder = useRef(null);

  useEffect(() => {
    if (near || failed) return;
    if (!("IntersectionObserver" in window)) return setNear(true);
    const watcher = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "400px" });
    watcher.observe(holder.current);
    return () => watcher.disconnect();
  }, [near, failed]);

  const drawn = (
    <div role="img" aria-label={mark(fill(t("barangay.where.mapLabel"), { name: barangay.name }))}>
      <LocatorMap psgc={barangay.psgc} others={others} />
    </div>
  );
  if (failed || !near) return <div ref={holder}>{drawn}</div>;
  return (
    <div ref={holder}>
      <Suspense fallback={drawn}>
        <WhereMap barangay={barangay} onFail={() => setFailed(true)} />
      </Suspense>
    </div>
  );
}
