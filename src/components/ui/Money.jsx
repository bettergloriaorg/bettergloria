// An amount in pesos. Screen readers do not read the peso sign reliably, so the
// sign is hidden from them and the word follows the number in visually hidden
// text ("50 pesos"). The word comes from the translation files, so Tagalog
// readers hear "piso".

import { Fragment } from "react";
import { useT } from "../../lib/I18n.jsx";

export default function Money({ amount }) {
  const t = useT();
  const word = t(amount === 1 ? "shared.money.peso" : "shared.money.pesos");
  return (
    <>
      <span aria-hidden="true">₱</span>
      {amount.toLocaleString("en-US")}
      <span className="sr-only"> {word}</span>
    </>
  );
}

// Free text that may mention amounts ("₱5 for students"): each amount becomes
// a <Money />, the rest is left as written.
export function PesoText({ text }) {
  const parts = String(text).split(/(₱\s?\d[\d,]*(?:\.\d+)?)/g);
  return parts.map((part, i) => {
    const m = /^₱\s?(\d[\d,]*(?:\.\d+)?)$/.exec(part);
    return m ? <Money key={i} amount={Number(m[1].replace(/,/g, ""))} /> : <Fragment key={i}>{part}</Fragment>;
  });
}
