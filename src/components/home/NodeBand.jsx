// A thin decorative strip of colored segments, like the nodes on a bamboo
// stalk. It sits between the hero and the hotlines strip. Each number is the
// segment's width in the 1440px design; flex-grow keeps the same proportions
// at any screen width. Purely decorative, so it is hidden from screen readers.

const nodes = [
  { color: "#0f7a52", width: 220 },
  { color: "#6fcea4", width: 140 },
  { color: "#0a4c36", width: 300 },
  { color: "#b4873a", width: 90 },
  { color: "#0f7a52", width: 260 },
  { color: "#e0c27e", width: 160 },
  { color: "#0a4c36", width: 270 },
];

export default function NodeBand() {
  return (
    <div className="node-band" aria-hidden="true">
      {nodes.map((n, i) => (
        <span
          key={i}
          style={{ flexGrow: n.width, backgroundColor: n.color }}
        />
      ))}
    </div>
  );
}
