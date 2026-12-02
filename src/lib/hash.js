// A short fingerprint of a piece of English text.
//
// Each Filipino translation stores the fingerprint of the English it was
// translated from. If the English changes later, the fingerprints no longer
// match and the translation is "stale". The site and the check script both
// import this one function, so they always agree.
//
// This is FNV-1a: tiny, synchronous, and good enough to notice an edit. It is
// not meant for security.

export function fingerprint(text) {
  const s = String(text).trim();
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}
