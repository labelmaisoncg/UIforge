/**
 * Element Detector
 *
 * Identifies semantic UI sections inside a React component source.
 * Returns a Figma-style layer list: Hero, Nav, Cards, Buttons, etc.
 */

export type ElementKind =
  | "hero"
  | "nav"
  | "button"
  | "card"
  | "form"
  | "input"
  | "table"
  | "sidebar"
  | "footer"
  | "header"
  | "section"
  | "container"
  | "text"
  | "image"
  | "badge"
  | "modal"
  | "unknown";

export interface DetectedElement {
  uid: string;           // unique id
  kind: ElementKind;
  label: string;         // e.g. "Primary Button", "Hero Section"
  icon: string;          // emoji
  classes: string;       // current tailwind classes
  line: number;
  tagName: string;
  children?: DetectedElement[];
}

const KIND_META: Record<ElementKind, { icon: string; prefix: string }> = {
  hero:      { icon: "🦸", prefix: "Hero" },
  nav:       { icon: "🧭", prefix: "Nav" },
  button:    { icon: "🔲", prefix: "Button" },
  card:      { icon: "🃏", prefix: "Card" },
  form:      { icon: "📋", prefix: "Form" },
  input:     { icon: "🔤", prefix: "Input" },
  table:     { icon: "📊", prefix: "Table" },
  sidebar:   { icon: "📐", prefix: "Sidebar" },
  footer:    { icon: "⬇️", prefix: "Footer" },
  header:    { icon: "⬆️", prefix: "Header" },
  section:   { icon: "▪️", prefix: "Section" },
  container: { icon: "📦", prefix: "Container" },
  text:      { icon: "Ⓣ", prefix: "Text" },
  image:     { icon: "🖼️", prefix: "Image" },
  badge:     { icon: "🏷️", prefix: "Badge" },
  modal:     { icon: "🪟", prefix: "Modal" },
  unknown:   { icon: "◻️", prefix: "Element" },
};

// Patterns to detect element kind from tag + classes
function detectKind(tagName: string, classes: string, innerText: string): ElementKind {
  const c = classes.toLowerCase();
  const t = tagName.toLowerCase();
  const txt = innerText.toLowerCase();

  if (t === "nav" || c.includes("navbar") || c.includes("navigation") || txt.includes("menu")) return "nav";
  if (t === "footer" || c.includes("footer")) return "footer";
  if (t === "header" || c.includes("header")) return "header";
  if (t === "form" || t === "fieldset") return "form";
  if (t === "input" || t === "textarea" || t === "select") return "input";
  if (t === "button" || (t === "a" && (c.includes("btn") || c.includes("button")))) return "button";
  if (t === "table" || t === "thead" || t === "tbody") return "table";
  if (t === "img" || t === "picture" || t === "figure") return "image";

  // Class-based heuristics
  if (c.includes("hero") || (c.includes("min-h-screen") && c.includes("flex"))) return "hero";
  if (c.includes("card") || (c.includes("rounded") && c.includes("shadow") && c.includes("p-"))) return "card";
  if (c.includes("sidebar") || c.includes("side-bar")) return "sidebar";
  if (c.includes("modal") || c.includes("dialog")) return "modal";
  if (c.includes("badge") || (c.includes("rounded-full") && c.includes("px-") && c.includes("text-xs"))) return "badge";

  // Generic containers
  if (t === "section") return "section";
  if (t === "main" || t === "article" || t === "aside") return "section";
  if (t === "div" && (c.includes("container") || c.includes("max-w-") || c.includes("mx-auto"))) return "container";
  if (t === "h1" || t === "h2" || t === "h3" || t === "p" || t === "span") return "text";

  return "unknown";
}

function buildLabel(kind: ElementKind, index: number, innerText: string): string {
  const meta = KIND_META[kind];
  if (innerText.trim().length > 0 && innerText.trim().length < 30) {
    return `${meta.prefix}: ${innerText.trim().slice(0, 25)}`;
  }
  return index > 0 ? `${meta.prefix} ${index + 1}` : meta.prefix;
}

/**
 * Parse a JSX/TSX source file and return a flat list of detected UI elements.
 */
export function detectElements(source: string): DetectedElement[] {
  const results: DetectedElement[] = [];
  const kindCounts: Partial<Record<ElementKind, number>> = {};

  const lines = source.split("\n");
  // Match opening JSX tags that have className
  const tagRegex = /<([a-zA-Z][a-zA-Z0-9]*)\s[^>]*className="([^"]*)"[^>]*>([^<]{0,60})/g;

  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(source)) !== null) {
    const tagName = match[1];
    const classes = match[2];
    const innerText = match[3].trim();

    // Skip tiny utility wrappers (less than 2 classes)
    if (classes.split(" ").filter(Boolean).length < 2) continue;

    const kind = detectKind(tagName, classes, innerText);
    if (kind === "unknown" && !classes.includes("flex") && !classes.includes("grid") && !classes.includes("p-") && !classes.includes("bg-")) continue;

    const count = kindCounts[kind] ?? 0;
    kindCounts[kind] = count + 1;

    // Compute line number
    const beforeMatch = source.slice(0, match.index);
    const line = (beforeMatch.match(/\n/g) ?? []).length + 1;

    const uid = `${line}:${match.index % 1000}`;
    const label = buildLabel(kind, count, innerText);
    const meta = KIND_META[kind];

    results.push({
      uid,
      kind,
      label,
      icon: meta.icon,
      classes,
      line,
      tagName,
    });
  }

  // Deduplicate by classes (keep first occurrence)
  const seen = new Set<string>();
  return results.filter((el) => {
    if (seen.has(el.classes)) return false;
    seen.add(el.classes);
    return true;
  });
}
