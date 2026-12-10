/**
 * The drawing model every print template produces and every writer (SVG,
 * PDF) consumes. Units are millimetres, y points down, (0, 0) is the top-left
 * corner of the trim box. Text is already outlined to paths, so print files
 * never depend on installed fonts.
 */

export type Node =
  | { kind: "rect"; x: number; y: number; w: number; h: number; fill: string; r?: number }
  | { kind: "path"; d: string; fill: string; evenOdd?: boolean }
  | { kind: "group"; x: number; y: number; scale: number; children: Node[] };

export interface Page {
  /** File-name part, e.g. "front". */
  name: string;
  /** Trim size, mm. */
  w: number;
  h: number;
  /** Bleed on every side, mm (0 for transparent print areas such as a tee). */
  bleed: number;
  nodes: Node[];
}

export interface PrintDoc {
  /** Application id from the catalog, e.g. "business-card". */
  id: string;
  /** Turkish display name, for the studio. */
  name: string;
  pages: Page[];
}

export interface FontRef {
  family: string;
  weight: number;
}
