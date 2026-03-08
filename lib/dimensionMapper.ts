/**
 * Dimension Mapper — Convert between pixels and Tailwind spacing/sizing classes.
 * Tailwind uses 4px base scale: 1 unit = 4px (w-1=4px, w-4=16px, w-12=48px).
 * Used for direct manipulation: user drags → px → Tailwind class.
 */

const SNAP_GRID = 4; // 4px snap grid for professional alignment

// Tailwind width/height scale (rem → px at 16px base): w-1=0.25rem=4px, w-4=1rem=16px
const TAILWIND_TO_PX: Record<string, number> = {
  "0": 0,
  px: 1,
  "0.5": 2,
  "1": 4,
  "1.5": 6,
  "2": 8,
  "2.5": 10,
  "3": 12,
  "3.5": 14,
  "4": 16,
  "5": 20,
  "6": 24,
  "7": 28,
  "8": 32,
  "9": 36,
  "10": 40,
  "11": 44,
  "12": 48,
  "14": 56,
  "16": 64,
  "20": 80,
  "24": 96,
  "28": 112,
  "32": 128,
  "36": 144,
  "40": 160,
  "44": 176,
  "48": 192,
  "52": 208,
  "56": 224,
  "60": 240,
  "64": 256,
  "72": 288,
  "80": 320,
  "96": 384,
  auto: -1,
  full: -2,
  screen: -3,
  min: -4,
  max: -5,
  fit: -6,
};

// Reverse: px → closest Tailwind value
const PX_TO_TAILWIND_ENTRIES = Object.entries(TAILWIND_TO_PX)
  .filter(([, px]) => px >= 0)
  .sort(([, a], [, b]) => a - b) as [string, number][];

export function snapToGrid(value: number): number {
  return Math.round(value / SNAP_GRID) * SNAP_GRID;
}

export function pxToTailwindSpacing(px: number): string {
  const snapped = snapToGrid(px);
  if (snapped <= 0) return "";
  // Find closest Tailwind value
  let best = "";
  let bestDiff = Infinity;
  for (const [tw, val] of PX_TO_TAILWIND_ENTRIES) {
    const diff = Math.abs(val - snapped);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = tw;
    }
  }
  return best;
}

export function tailwindSpacingToPx(tw: string): number | null {
  const val = TAILWIND_TO_PX[tw];
  return val !== undefined && val >= 0 ? val : null;
}

/** Parse width/height from classes: w-48, w-72, h-24, etc. */
export function parseSizeFromClasses(classes: string): { width?: number; height?: number } {
  const result: { width?: number; height?: number } = {};
  const parts = classes.split(/\s+/);
  for (const p of parts) {
    const wMatch = p.match(/^w-(.+)$/);
    const hMatch = p.match(/^h-(.+)$/);
    if (wMatch) {
      const px = tailwindSpacingToPx(wMatch[1]);
      if (px !== null) result.width = px;
    }
    if (hMatch) {
      const px = tailwindSpacingToPx(hMatch[1]);
      if (px !== null) result.height = px;
    }
  }
  return result;
}

/** Parse padding from classes: p-4, px-6, py-2, pt-4, etc. */
export function parsePaddingFromClasses(classes: string): { top?: number; right?: number; bottom?: number; left?: number } {
  const result: { top?: number; right?: number; bottom?: number; left?: number } = {};
  const parts = classes.split(/\s+/);
  for (const p of parts) {
    const pt = p.match(/^pt-(.+)$/);
    const pr = p.match(/^pr-(.+)$/);
    const pb = p.match(/^pb-(.+)$/);
    const pl = p.match(/^pl-(.+)$/);
    const px = p.match(/^px-(.+)$/);
    const py = p.match(/^py-(.+)$/);
    const pa = p.match(/^p-(.+)$/);
    const set = (v: string) => tailwindSpacingToPx(v);
    if (pt) { const x = set(pt[1]); if (x !== null) result.top = x; }
    if (pr) { const x = set(pr[1]); if (x !== null) result.right = x; }
    if (pb) { const x = set(pb[1]); if (x !== null) result.bottom = x; }
    if (pl) { const x = set(pl[1]); if (x !== null) result.left = x; }
    if (px) { const x = set(px[1]); if (x !== null) { result.left = x; result.right = x; } }
    if (py) { const x = set(py[1]); if (x !== null) { result.top = x; result.bottom = x; } }
    if (pa) { const x = set(pa[1]); if (x !== null) { result.top = x; result.right = x; result.bottom = x; result.left = x; } }
  }
  return result;
}

/** Parse margin from classes */
export function parseMarginFromClasses(classes: string): { top?: number; right?: number; bottom?: number; left?: number } {
  const result: { top?: number; right?: number; bottom?: number; left?: number } = {};
  const parts = classes.split(/\s+/);
  for (const p of parts) {
    const mt = p.match(/^mt-(.+)$/);
    const mr = p.match(/^mr-(.+)$/);
    const mb = p.match(/^mb-(.+)$/);
    const ml = p.match(/^ml-(.+)$/);
    const mx = p.match(/^mx-(.+)$/);
    const my = p.match(/^my-(.+)$/);
    const ma = p.match(/^m-(.+)$/);
    const set = (v: string) => tailwindSpacingToPx(v);
    if (mt) { const x = set(mt[1]); if (x !== null) result.top = x; }
    if (mr) { const x = set(mr[1]); if (x !== null) result.right = x; }
    if (mb) { const x = set(mb[1]); if (x !== null) result.bottom = x; }
    if (ml) { const x = set(ml[1]); if (x !== null) result.left = x; }
    if (mx) { const x = set(mx[1]); if (x !== null) { result.left = x; result.right = x; } }
    if (my) { const x = set(my[1]); if (x !== null) { result.top = x; result.bottom = x; } }
    if (ma) { const x = set(ma[1]); if (x !== null) { result.top = x; result.right = x; result.bottom = x; result.left = x; } }
  }
  return result;
}

/** Remove w-* and h-* classes from a class string */
function removeSizeClasses(classes: string): string {
  return classes
    .replace(/\bw-(?:0|px|0\.5|1|1\.5|2|2\.5|3|3\.5|4|5|6|7|8|9|10|11|12|14|16|20|24|28|32|36|40|44|48|52|56|60|64|72|80|96|auto|full|screen|min|max|fit)\b/g, "")
    .replace(/\bh-(?:0|px|0\.5|1|1\.5|2|2\.5|3|3\.5|4|5|6|7|8|9|10|11|12|14|16|20|24|28|32|36|40|44|48|52|56|60|64|72|80|96|auto|full|screen|min|max|fit)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Build new class string from dimension changes. Only replaces w-* and h-* for resize. */
export function buildClassesFromDimensions(
  currentClasses: string,
  changes: {
    width?: number;
    height?: number;
    paddingTop?: number;
    paddingRight?: number;
    paddingBottom?: number;
    paddingLeft?: number;
    marginTop?: number;
    marginRight?: number;
    marginBottom?: number;
    marginLeft?: number;
  }
): string {
  let out = currentClasses;
  if (changes.width !== undefined || changes.height !== undefined) {
    out = removeSizeClasses(out);
  }

  const add: string[] = [];
  if (changes.width !== undefined && changes.width > 0) {
    const tw = pxToTailwindSpacing(changes.width);
    if (tw) add.push(`w-${tw}`);
  }
  if (changes.height !== undefined && changes.height > 0) {
    const tw = pxToTailwindSpacing(changes.height);
    if (tw) add.push(`h-${tw}`);
  }
  if (changes.paddingTop !== undefined && changes.paddingTop >= 0) {
    const tw = pxToTailwindSpacing(changes.paddingTop);
    if (tw) add.push(`pt-${tw}`);
  }
  if (changes.paddingRight !== undefined && changes.paddingRight >= 0) {
    const tw = pxToTailwindSpacing(changes.paddingRight);
    if (tw) add.push(`pr-${tw}`);
  }
  if (changes.paddingBottom !== undefined && changes.paddingBottom >= 0) {
    const tw = pxToTailwindSpacing(changes.paddingBottom);
    if (tw) add.push(`pb-${tw}`);
  }
  if (changes.paddingLeft !== undefined && changes.paddingLeft >= 0) {
    const tw = pxToTailwindSpacing(changes.paddingLeft);
    if (tw) add.push(`pl-${tw}`);
  }
  if (changes.marginTop !== undefined && changes.marginTop >= 0) {
    const tw = pxToTailwindSpacing(changes.marginTop);
    if (tw) add.push(`mt-${tw}`);
  }
  if (changes.marginRight !== undefined && changes.marginRight >= 0) {
    const tw = pxToTailwindSpacing(changes.marginRight);
    if (tw) add.push(`mr-${tw}`);
  }
  if (changes.marginBottom !== undefined && changes.marginBottom >= 0) {
    const tw = pxToTailwindSpacing(changes.marginBottom);
    if (tw) add.push(`mb-${tw}`);
  }
  if (changes.marginLeft !== undefined && changes.marginLeft >= 0) {
    const tw = pxToTailwindSpacing(changes.marginLeft);
    if (tw) add.push(`ml-${tw}`);
  }

  const combined = [...out.split(" ").filter(Boolean), ...add].join(" ");
  return combined.replace(/\s+/g, " ").trim();
}
