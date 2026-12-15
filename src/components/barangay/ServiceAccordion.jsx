// A list of services where each one opens to show its details. Built to the
// WAI-ARIA accordion pattern:
//   - each row title is a heading containing one real <button>;
//   - the button says whether its panel is open (aria-expanded) and which
//     panel it controls (aria-controls);
//   - Enter and Space open and close it (that comes with <button>);
//   - a closed panel is hidden from everyone, not just from sight;
//   - several rows can be open at once, and nothing moves or animates, so
//     reduced-motion settings need no special case;
//   - the open or closed state is shown by the chevron turning AND by the
//     button saying so to assistive technology, never by color alone.
//
// `items` is a list of { id, name, summary, details }. `summary` is the muted
// line under the name while the row is closed. `details` is a list of
// { label, value } shown when it is open. `level` is the heading level.

import { useId, useState } from "react";
import Icon from "../ui/Icon.jsx";

export default function ServiceAccordion({ items, level = 3 }) {
  const base = useId();
  const [open, setOpen] = useState(() => new Set());
  const Heading = `h${level}`;

  const toggle = (id) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <ul className="bp-acc">
      {items.map((item, index) => {
        const isOpen = open.has(item.id);
        const buttonId = `${base}-b-${index}`;
        const panelId = `${base}-p-${index}`;
        return (
          <li key={item.id} className="bp-acc__item">
            <Heading className="bp-acc__heading">
              <button
                type="button"
                id={buttonId}
                className="bp-acc__button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(item.id)}
              >
                <span className="bp-acc__text">
                  <span className="bp-acc__name">{item.name}</span>
                  {item.summary && <span className="bp-acc__summary">{item.summary}</span>}
                </span>
                <Icon name="chevron-down" size={20} />
              </button>
            </Heading>
            <div id={panelId} role="region" aria-labelledby={buttonId} className="bp-acc__panel" hidden={!isOpen}>
              <dl className="bp-rows bp-rows--stacked">
                {item.details.map((d) => (
                  <div key={d.label}>
                    <dt>{d.label}</dt>
                    <dd>{d.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
