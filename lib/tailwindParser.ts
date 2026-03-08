/**
 * Tailwind Class Parser
 *
 * Safely parses and updates Tailwind CSS classes in React component source code.
 * ONLY modifies className attributes - never touches logic, hooks, or API calls.
 */

// ─────────────────────────────────────────────
// Tailwind class categories (prefix patterns)
// ─────────────────────────────────────────────

export const TAILWIND_CATEGORIES = {
  // Spacing – padding
  padding: /^p[trblxyse]?-/,
  // Spacing – margin
  margin: /^-?m[trblxyse]?-/,
  // Typography – size
  fontSize: /^text-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|8xl|9xl)$/,
  // Typography – weight
  fontWeight: /^font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)$/,
  // Typography – line height
  lineHeight: /^leading-/,
  // Typography – letter spacing
  letterSpacing: /^tracking-/,
  // Typography – text align
  textAlign: /^text-(left|center|right|justify|start|end)$/,
  // Text color
  textColor: /^text-(?!xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|8xl|9xl|left|center|right|justify|start|end|opacity)/,
  // Background color
  backgroundColor: /^bg-(?!opacity|gradient|clip|origin|repeat|attachment|size|position)/,
  // Border radius
  borderRadius: /^rounded/,
  // Border width
  borderWidth: /^border(-[trblxy])?(-\d+)?$/,
  // Border color
  borderColor: /^border-(?!opacity|collapse|separate|spacing|[trblxy]-)/,
  // Shadow
  shadow: /^shadow/,
  // Opacity
  opacity: /^opacity-/,
  // Display
  display: /^(block|inline-block|inline|flex|inline-flex|grid|inline-grid|hidden)$/,
  // Flex direction
  flexDirection: /^flex-(row|col|row-reverse|col-reverse)$/,
  // Justify content
  justifyContent: /^justify-/,
  // Align items
  alignItems: /^items-/,
  // Gap
  gap: /^gap[xy]?-/,
  // Width
  width: /^w-/,
  // Height
  height: /^h-/,
  // Max width
  maxWidth: /^max-w-/,
  // Overflow
  overflow: /^overflow/,
  // Transition
  transition: /^transition/,
  // Cursor
  cursor: /^cursor-/,
  // Z-index
  zIndex: /^z-/,
  // Position
  position: /^(static|fixed|absolute|relative|sticky)$/,
  // Inset (top/right/bottom/left)
  inset: /^(inset|top|right|bottom|left)-/,
};

// ─────────────────────────────────────────────
// Style property → Tailwind class prefix map
// ─────────────────────────────────────────────

export const STYLE_TO_TAILWIND: Record<string, (value: string) => string[]> = {
  paddingTop: (v) => [`pt-${v}`],
  paddingRight: (v) => [`pr-${v}`],
  paddingBottom: (v) => [`pb-${v}`],
  paddingLeft: (v) => [`pl-${v}`],
  paddingX: (v) => [`px-${v}`],
  paddingY: (v) => [`py-${v}`],
  padding: (v) => [`p-${v}`],
  marginTop: (v) => [`mt-${v}`],
  marginRight: (v) => [`mr-${v}`],
  marginBottom: (v) => [`mb-${v}`],
  marginLeft: (v) => [`ml-${v}`],
  marginX: (v) => [`mx-${v}`],
  marginY: (v) => [`my-${v}`],
  margin: (v) => [`m-${v}`],
  fontSize: (v) => [`text-${v}`],
  fontWeight: (v) => [`font-${v}`],
  lineHeight: (v) => [`leading-${v}`],
  letterSpacing: (v) => [`tracking-${v}`],
  textAlign: (v) => [`text-${v}`],
  textColor: (v) => [`text-${v}`],
  backgroundColor: (v) => [`bg-${v}`],
  borderRadius: (v) => (v === "none" ? ["rounded-none"] : v === "full" ? ["rounded-full"] : [`rounded-${v}`]),
  borderWidth: (v) => (v === "1" ? ["border"] : [`border-${v}`]),
  borderColor: (v) => [`border-${v}`],
  shadow: (v) => (v === "none" ? ["shadow-none"] : v === "DEFAULT" ? ["shadow"] : [`shadow-${v}`]),
  opacity: (v) => [`opacity-${v}`],
  display: (v) => [v],
  flexDirection: (v) => [`flex-${v}`],
  justifyContent: (v) => [`justify-${v}`],
  alignItems: (v) => [`items-${v}`],
  gap: (v) => [`gap-${v}`],
  gapX: (v) => [`gap-x-${v}`],
  gapY: (v) => [`gap-y-${v}`],
  width: (v) => [`w-${v}`],
  height: (v) => [`h-${v}`],
  maxWidth: (v) => [`max-w-${v}`],
  overflow: (v) => [`overflow-${v}`],
};

// ─────────────────────────────────────────────
// Extract className string from JSX source
// ─────────────────────────────────────────────

export interface ClassNameMatch {
  full: string;       // The full match: className="..."
  classes: string;    // Just the class string
  start: number;      // Index in source where `classes` starts
  end: number;        // Index in source where `classes` ends
}

export function extractClassNames(source: string): ClassNameMatch[] {
  const results: ClassNameMatch[] = [];
  // Match className="..." or className={`...`} or className={'...'}
  const regex = /className=(?:"([^"]*?)"|'([^']*?)'|`([^`]*?)`)/g;
  let match;
  while ((match = regex.exec(source)) !== null) {
    const classes = match[1] ?? match[2] ?? match[3] ?? "";
    const quoteChar = match[0][10]; // character after className=
    const classesStart = match.index + "className=".length + 1;
    results.push({
      full: match[0],
      classes,
      start: classesStart,
      end: classesStart + classes.length,
    });
  }
  return results;
}

// ─────────────────────────────────────────────
// Determine category of a Tailwind class
// ─────────────────────────────────────────────

export function getClassCategory(cls: string): string | null {
  // Strip responsive/state prefixes (sm:, hover:, focus:, dark:, etc.)
  const base = cls.replace(/^[a-z]+:/, "");
  for (const [category, pattern] of Object.entries(TAILWIND_CATEGORIES)) {
    if (pattern.test(base)) return category;
  }
  return null;
}

// ─────────────────────────────────────────────
// Parse a class string into individual classes
// ─────────────────────────────────────────────

export function parseClassString(classString: string): string[] {
  return classString
    .split(/\s+/)
    .map((c) => c.trim())
    .filter(Boolean);
}

// ─────────────────────────────────────────────
// Apply style changes to an existing class string
// ─────────────────────────────────────────────

export function applyStylesToClassString(
  currentClasses: string,
  styleChanges: Record<string, string>
): string {
  const classes = parseClassString(currentClasses);

  // Build new classes from style changes
  const newClasses: string[] = [];
  for (const [prop, value] of Object.entries(styleChanges)) {
    const generator = STYLE_TO_TAILWIND[prop];
    if (generator && value) {
      newClasses.push(...generator(value));
    }
  }

  // Determine which categories are being replaced
  const replacedCategories = new Set<string>();
  for (const cls of newClasses) {
    const cat = getClassCategory(cls);
    if (cat) replacedCategories.add(cat);
  }

  // Keep existing classes that aren't in replaced categories
  const kept = classes.filter((cls) => {
    const cat = getClassCategory(cls);
    if (!cat) return true; // Unknown class – always keep
    return !replacedCategories.has(cat);
  });

  // Merge: kept + new, dedup
  const merged = [...new Set([...kept, ...newClasses])];
  return merged.join(" ");
}

// ─────────────────────────────────────────────
// Update a specific className in source code
// ─────────────────────────────────────────────

export function updateClassNameInSource(
  source: string,
  targetClasses: string,
  newClasses: string
): string {
  // Escape for regex
  const escaped = targetClasses.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Replace exact className value
  const pattern = new RegExp(`(className=["'\`])${escaped}(["'\`])`, "g");
  return source.replace(pattern, `$1${newClasses}$2`);
}

// ─────────────────────────────────────────────
// Parse Tailwind classes → StyleProperties object
// ─────────────────────────────────────────────

export function classesToStyleProperties(classString: string): Record<string, string> {
  const classes = parseClassString(classString);
  const props: Record<string, string> = {};

  for (const cls of classes) {
    // Strip state/responsive prefix for analysis
    const base = cls.replace(/^[a-z-]+:/, "");

    // Padding
    const pMatch = base.match(/^p([trblxy])?-(.+)$/);
    if (pMatch) {
      const dir = pMatch[1] ?? "";
      const val = pMatch[2];
      if (dir === "") { props.padding = val; props.paddingTop = val; props.paddingRight = val; props.paddingBottom = val; props.paddingLeft = val; }
      else if (dir === "t") props.paddingTop = val;
      else if (dir === "r") props.paddingRight = val;
      else if (dir === "b") props.paddingBottom = val;
      else if (dir === "l") props.paddingLeft = val;
      else if (dir === "x") { props.paddingLeft = val; props.paddingRight = val; }
      else if (dir === "y") { props.paddingTop = val; props.paddingBottom = val; }
      continue;
    }

    // Margin
    const mMatch = base.match(/^-?m([trblxy])?-(.+)$/);
    if (mMatch) {
      const dir = mMatch[1] ?? "";
      const val = (base.startsWith("-") ? "-" : "") + mMatch[2];
      if (dir === "") { props.margin = val; }
      else if (dir === "t") props.marginTop = val;
      else if (dir === "r") props.marginRight = val;
      else if (dir === "b") props.marginBottom = val;
      else if (dir === "l") props.marginLeft = val;
      else if (dir === "x") { props.marginLeft = val; props.marginRight = val; }
      else if (dir === "y") { props.marginTop = val; props.marginBottom = val; }
      continue;
    }

    // Text size
    const textSizeMatch = base.match(/^text-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|8xl|9xl)$/);
    if (textSizeMatch) { props.fontSize = textSizeMatch[1]; continue; }

    // Font weight
    const fontWeightMatch = base.match(/^font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)$/);
    if (fontWeightMatch) { props.fontWeight = fontWeightMatch[1]; continue; }

    // Line height
    const leadingMatch = base.match(/^leading-(.+)$/);
    if (leadingMatch) { props.lineHeight = leadingMatch[1]; continue; }

    // Letter spacing
    const trackingMatch = base.match(/^tracking-(.+)$/);
    if (trackingMatch) { props.letterSpacing = trackingMatch[1]; continue; }

    // Text align
    const alignMatch = base.match(/^text-(left|center|right|justify|start|end)$/);
    if (alignMatch) { props.textAlign = alignMatch[1]; continue; }

    // Background color
    const bgMatch = base.match(/^bg-(.+)$/);
    if (bgMatch && !bgMatch[1].match(/^(opacity|gradient|clip|origin|repeat|attachment|size|position)/)) {
      props.backgroundColor = bgMatch[1]; continue;
    }

    // Text color
    const textColorMatch = base.match(/^text-(.+)$/);
    if (textColorMatch && !textColorMatch[1].match(/^(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|8xl|9xl|left|center|right|justify|start|end|opacity)/)) {
      props.textColor = textColorMatch[1]; continue;
    }

    // Border radius
    if (base === "rounded") { props.borderRadius = "DEFAULT"; continue; }
    const roundedMatch = base.match(/^rounded-(.+)$/);
    if (roundedMatch) { props.borderRadius = roundedMatch[1]; continue; }

    // Shadow
    if (base === "shadow") { props.shadow = "DEFAULT"; continue; }
    const shadowMatch = base.match(/^shadow-(.+)$/);
    if (shadowMatch) { props.shadow = shadowMatch[1]; continue; }

    // Display
    if (["block","inline-block","inline","flex","inline-flex","grid","inline-grid","hidden"].includes(base)) {
      props.display = base; continue;
    }

    // Flex direction
    const flexDirMatch = base.match(/^flex-(row|col|row-reverse|col-reverse)$/);
    if (flexDirMatch) { props.flexDirection = flexDirMatch[1]; continue; }

    // Justify
    const justifyMatch = base.match(/^justify-(.+)$/);
    if (justifyMatch) { props.justifyContent = justifyMatch[1]; continue; }

    // Align items
    const itemsMatch = base.match(/^items-(.+)$/);
    if (itemsMatch) { props.alignItems = itemsMatch[1]; continue; }

    // Gap
    const gapMatch = base.match(/^gap([xy])?-(.+)$/);
    if (gapMatch) {
      if (!gapMatch[1]) props.gap = gapMatch[2];
      else if (gapMatch[1] === "x") props.gapX = gapMatch[2];
      else props.gapY = gapMatch[2];
      continue;
    }

    // Width
    const widthMatch = base.match(/^w-(.+)$/);
    if (widthMatch) { props.width = widthMatch[1]; continue; }

    // Height
    const heightMatch = base.match(/^h-(.+)$/);
    if (heightMatch) { props.height = heightMatch[1]; continue; }

    // Max width
    const maxWMatch = base.match(/^max-w-(.+)$/);
    if (maxWMatch) { props.maxWidth = maxWMatch[1]; continue; }

    // Opacity
    const opacityMatch = base.match(/^opacity-(.+)$/);
    if (opacityMatch) { props.opacity = opacityMatch[1]; continue; }

    // Border width
    if (base === "border") { props.borderWidth = "1"; continue; }
    const borderWidthMatch = base.match(/^border-(\d+)$/);
    if (borderWidthMatch) { props.borderWidth = borderWidthMatch[1]; continue; }
  }

  return props;
}
