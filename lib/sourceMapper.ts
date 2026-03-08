/**
 * Source Mapper
 *
 * Injects data-uiforge-* attributes into JSX source so the preview iframe
 * can report back the exact file + line number when an element is clicked.
 *
 * Only adds attributes — never modifies className or logic.
 *
 * Input:
 *   <button className="p-2 bg-blue-500">
 *
 * Output (injected, not saved):
 *   <button data-uiforge-file="components/Button.tsx" data-uiforge-line="12"
 *           data-uiforge-classes="p-2 bg-blue-500" className="p-2 bg-blue-500">
 */

export interface ElementMapping {
  file: string;
  line: number;
  col: number;
  classes: string;
  tagName: string;
  uid: string; // unique id for this element in this file
}

/**
 * Inject data-uiforge-* attributes into JSX source for source mapping.
 * This modified source is ONLY used for the preview – never written back to GitHub.
 */
export function injectSourceMappingAttributes(source: string, filePath: string): string {
  const lines = source.split("\n");
  const result: string[] = [];
  const mappings: ElementMapping[] = [];

  lines.forEach((line, lineIndex) => {
    // Match opening JSX tags with className
    const tagRegex = /<([a-zA-Z][a-zA-Z0-9.]*)\s([^>]*className=(?:"([^"]*?)"|'([^']*?)')([^>]*))\s*\/?>/g;
    let modified = line;
    let offset = 0;
    let match: RegExpExecArray | null;

    const lineRegex = new RegExp(tagRegex.source, "g");
    while ((match = lineRegex.exec(line)) !== null) {
      const tagName = match[1];
      const classes = match[3] ?? match[4] ?? "";
      const uid = `${filePath}:${lineIndex + 1}:${match.index}`;

      mappings.push({
        file: filePath,
        line: lineIndex + 1,
        col: match.index,
        classes,
        tagName,
        uid,
      });

      // Build the data attributes to inject
      const attrs = [
        `data-uiforge-file="${escapeAttr(filePath)}"`,
        `data-uiforge-line="${lineIndex + 1}"`,
        `data-uiforge-col="${match.index}"`,
        `data-uiforge-classes="${escapeAttr(classes)}"`,
        `data-uiforge-tag="${escapeAttr(tagName)}"`,
      ].join(" ");

      // Insert after the opening tag name
      const insertAt = match.index + offset + 1 + tagName.length;
      modified =
        modified.slice(0, insertAt) +
        " " +
        attrs +
        modified.slice(insertAt);
      offset += attrs.length + 1;
    }

    result.push(modified);
  });

  return result.join("\n");
}

function escapeAttr(value: string): string {
  return value.replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Find the exact character range for a className value in source.
 * Used to do surgical replacement without touching anything else.
 */
export interface ClassNameLocation {
  start: number; // absolute char index in source
  end: number;
  line: number;
  col: number;
  value: string;
}

export function findClassNameLocations(source: string): ClassNameLocation[] {
  const results: ClassNameLocation[] = [];
  // Match className="...", className='...', className={`...`}
  const regex = /className=(?:"([^"]*?)"|'([^']*?)')/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(source)) !== null) {
    const value = match[1] ?? match[2] ?? "";
    // +11 to skip past className=" (10 chars + the quote)
    const valueStart = match.index + "className=".length + 1;
    const valueEnd = valueStart + value.length;

    // Compute line/col
    const before = source.slice(0, match.index);
    const lineBreaks = (before.match(/\n/g) ?? []).length;
    const lastNewline = before.lastIndexOf("\n");
    const col = match.index - lastNewline - 1;

    results.push({
      start: valueStart,
      end: valueEnd,
      line: lineBreaks + 1,
      col,
      value,
    });
  }

  return results;
}

/**
 * Surgical replacement: update only the className at the given location.
 * Falls back to string replace if location is unavailable.
 */
export function replaceClassNameAtLocation(
  source: string,
  location: ClassNameLocation,
  newClasses: string
): string {
  return source.slice(0, location.start) + newClasses + source.slice(location.end);
}

/**
 * Find the best matching location for a given class string on a given line.
 */
export function findLocationForClasses(
  source: string,
  classes: string,
  preferredLine?: number
): ClassNameLocation | null {
  const locations = findClassNameLocations(source);

  // Exact match on preferred line first
  if (preferredLine) {
    const onLine = locations.find((l) => l.line === preferredLine && l.value === classes);
    if (onLine) return onLine;
  }

  // Exact match anywhere
  return locations.find((l) => l.value === classes) ?? null;
}
