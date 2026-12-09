import type { ReferenceCard } from "@brand-anything/core";

/** Draws an original CSS preview for a reference card — no third-party imagery. */
export function RefPreview({ card }: { card: ReferenceCard }) {
  const [a, b = "#111", c = b, d = c] = card.swatch;
  const look = card.look ?? "flat";
  const tile: React.CSSProperties = { background: a, color: b };

  if (look === "glass")
    Object.assign(tile, {
      background: `radial-gradient(120% 90% at 30% 10%, ${c}55, transparent 60%), linear-gradient(160deg, ${a}, ${b}22)`,
      boxShadow: `inset 0 1px 0 #ffffff55, inset 0 -18px 40px ${c}44`,
      color: d === a ? b : d,
    });
  if (look === "gradient") Object.assign(tile, { background: `linear-gradient(135deg, ${a}, ${b})`, color: "#fff" });
  if (look === "clay")
    Object.assign(tile, {
      boxShadow: `inset 0 -10px 0 ${b}22, inset 0 6px 14px #ffffff88, 0 8px 0 ${b}22`,
    });
  if (look === "line") Object.assign(tile, { outline: `3px solid ${b}`, outlineOffset: "-10px" });
  if (look === "pixel") Object.assign(tile, { imageRendering: "pixelated", fontFamily: "monospace" });
  if (look === "paper")
    Object.assign(tile, {
      backgroundImage: `linear-gradient(225deg, ${c} 0 14%, ${b}22 14% 16%, ${a} 16%)`,
    });
  if (look === "mono") Object.assign(tile, { fontFamily: "ui-monospace, monospace" });

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-[22%]" style={tile}>
      <div className="absolute inset-x-[18%] bottom-[16%] flex gap-1.5">
        {card.swatch.map((s) => (
          <span key={s} className="h-2.5 flex-1 rounded-full ring-1 ring-black/10" style={{ background: s }} />
        ))}
      </div>
      <span className="absolute inset-0 grid place-items-center pb-[14%] text-2xl font-bold">{card.glyph ?? ""}</span>
    </div>
  );
}

export function RefCard({
  card,
  selected,
  onToggle,
}: {
  card: ReferenceCard;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      className={`group rounded-3xl border p-3 text-left transition ${
        selected ? "border-ink bg-white shadow-[0_0_0_3px_var(--signal)]" : "border-line bg-white/60 hover:border-stock"
      }`}
    >
      <RefPreview card={card} />
      <p className="mt-3 font-semibold">{card.title}</p>
      <p className="text-sm text-graphite">{card.blurb}</p>
    </button>
  );
}
