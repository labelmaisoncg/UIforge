/**
 * JSX Inserter — Insert component JSX at target location in React/TSX source.
 * Uses AST-aware heuristics for safe insertion without full parsing.
 */

export interface InsertableComponent {
  tagName: string;
  defaultClasses: string;
  placeholder?: string;
}

/** Build JSX string for a component definition */
function buildJsx(def: InsertableComponent, indent: string): string {
  const { tagName, defaultClasses, placeholder } = def;
  const cls = defaultClasses ? ` className="${defaultClasses}"` : "";

  const selfClosing = ["img", "input", "br", "hr"].includes(tagName.toLowerCase());
  if (selfClosing) {
    if (tagName.toLowerCase() === "img") {
      return `${indent}<${tagName}${cls} src="/placeholder.svg" alt="Image" />`;
    }
    if (tagName.toLowerCase() === "input") {
      return `${indent}<${tagName}${cls} placeholder="${placeholder || "Input"}" />`;
    }
    return `${indent}<${tagName}${cls} />`;
  }

  const inner = placeholder || (tagName === "h2" ? "Heading" : tagName === "p" ? "Text content" : "");
  return `${indent}<${tagName}${cls}>\n${indent}  ${inner}\n${indent}</${tagName}>`;
}

/**
 * Find insertion point: after the root element's opening tag (as first child).
 * Handles common patterns: <div>, <main>, <section>, <> (fragment).
 */
function findRootInsertionPoint(content: string): { index: number; indent: string } | null {
  const returnMatch = content.match(/return\s*\(\s*\n\s*(<[>\w-]*)/);
  if (!returnMatch) return null;

  const afterReturn = returnMatch.index! + returnMatch[0].length;
  const rest = content.slice(afterReturn);
  const tagMatch = rest.match(/^(\s*)(<(?:Fragment|>|[\w-]+))(?:\s|>)/);
  if (!tagMatch) return null;

  const [, leadingSpaces, tag] = tagMatch;
  const childIndent = (leadingSpaces || "") + "  ";
  const isFragment = tag === "<>" || tag === "<Fragment";

  // Find the end of the opening tag
  let i = 0;
  let depth = 0;
  let inString = false;
  let stringChar = "";
  while (i < rest.length) {
    const c = rest[i];
    if (!inString) {
      if (c === '"' || c === "'" || c === "`") {
        inString = true;
        stringChar = c;
      } else if (c === "<" && rest[i + 1] !== "/") {
        depth++;
      } else if (c === ">" && !rest.slice(i).match(/^>\s*\//)) {
        if (depth === 0) {
          const insertIndex = afterReturn + i + 1;
          return { index: insertIndex, indent: childIndent };
        }
        depth--;
      }
    } else {
      if (c === "\\") i++;
      else if (c === stringChar) inString = false;
    }
    i++;
  }
  return null;
}

/**
 * Insert at end of root (before root's closing tag).
 * Uses indent matching for robustness.
 */
function findRootEndInsertionPoint(content: string): { index: number; indent: string } | null {
  const returnMatch = content.match(/return\s*\(\s*\n(\s*)(<)(?:Fragment|>|([\w-]+))(?:\s|>)/);
  if (!returnMatch) return null;

  const rootIndent = returnMatch[1] || "";
  const tagPart = returnMatch[3]; // div, section, etc. or undefined for Fragment
  const tagName = !tagPart || returnMatch[2] === ">" ? "Fragment" : tagPart;
  const closingTag = tagName === "Fragment" ? "</>" : `</${tagName}>`;
  const escapedIndent = rootIndent.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(\\n${escapedIndent})${closingTag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "g");
  let lastMatch: RegExpExecArray | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) lastMatch = m;
  if (!lastMatch) return null;

  const insertIndex = lastMatch.index! + lastMatch[1].length;
  const indent = rootIndent + "  ";
  return { index: insertIndex, indent };
}

/**
 * Insert component JSX into source at the root (as last child of root).
 */
export function insertComponentAtRoot(
  content: string,
  def: InsertableComponent
): { newContent: string; success: boolean } {
  const point = findRootEndInsertionPoint(content) ?? findRootInsertionPoint(content);
  if (!point) return { newContent: content, success: false };

  const jsx = buildJsx(def, point.indent);
  const before = content.slice(0, point.index);
  const after = content.slice(point.index);
  const newContent = `${before}\n${jsx}\n${after}`;
  return { newContent, success: true };
}

/**
 * Insert component as child of element at given line (by line number).
 */
export function insertComponentAtLine(
  content: string,
  def: InsertableComponent,
  afterLine: number
): { newContent: string; success: boolean } {
  const lines = content.split("\n");
  if (afterLine < 0 || afterLine >= lines.length) return { newContent: content, success: false };

  const targetLine = lines[afterLine];
  const indentMatch = targetLine.match(/^(\s*)/);
  const baseIndent = indentMatch ? indentMatch[1] : "";
  const childIndent = baseIndent + "  ";

  const jsx = buildJsx(def, childIndent);
  const insertIndex = lines.slice(0, afterLine + 1).join("\n").length;
  const before = content.slice(0, insertIndex);
  const after = content.slice(insertIndex);
  const newContent = `${before}\n${jsx}\n${after}`;
  return { newContent, success: true };
}
