/** Patterns a product can carry. Drawn from the brand's own mark, name and palette (packages/renderers/src/patterns.ts). */
export const PATTERN_IDS = ["repeat", "scatter", "checker", "name", "oversize", "arcs", "confetti", "terrazzo", "stripes", "bands", "zigzag", "waves", "dots", "grid"] as const;
export type PatternId = (typeof PATTERN_IDS)[number];

export const PATTERNS: { id: PatternId; name: string }[] = [
  { id: "repeat", name: "Logo dizisi" },
  { id: "scatter", name: "Serpme logo" },
  { id: "checker", name: "Dama" },
  { id: "name", name: "İsim tekrarı" },
  { id: "oversize", name: "Dev logo" },
  { id: "arcs", name: "Çeyrek daire" },
  { id: "confetti", name: "Konfeti" },
  { id: "terrazzo", name: "Terrazzo" },
  { id: "stripes", name: "Çapraz çizgi" },
  { id: "bands", name: "Yatay bant" },
  { id: "zigzag", name: "Zikzak" },
  { id: "waves", name: "Dalga" },
  { id: "dots", name: "Puantiye" },
  { id: "grid", name: "Kareli" },
];
