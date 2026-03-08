/**
 * React Component Parser
 *
 * Detects React/Next.js component files and extracts className usage.
 * Never modifies logic – read-only analysis.
 */

import { FileNode } from "@/types";

// File extensions considered as React components
export const REACT_EXTENSIONS = [".tsx", ".jsx", ".ts", ".js"];

// Directories to scan for components and pages
export const SCAN_DIRECTORIES = ["app", "pages", "components", "src"];

// Files/dirs to always ignore
export const IGNORE_PATTERNS = [
  "node_modules",
  ".next",
  ".git",
  "dist",
  "build",
  ".turbo",
  "coverage",
  "*.test.*",
  "*.spec.*",
  "*.stories.*",
];

export function isReactFile(filename: string): boolean {
  return REACT_EXTENSIONS.some((ext) => filename.endsWith(ext));
}

export function shouldIgnore(path: string): boolean {
  return IGNORE_PATTERNS.some((pattern) => {
    if (pattern.startsWith("*")) {
      const ext = pattern.replace("*", "");
      return path.includes(ext);
    }
    return path.includes(pattern);
  });
}

export function isComponentFile(path: string): boolean {
  if (!isReactFile(path)) return false;
  if (shouldIgnore(path)) return false;
  return SCAN_DIRECTORIES.some((dir) => path.includes(`/${dir}/`) || path.startsWith(`${dir}/`));
}

/**
 * Build a file tree from a flat list of GitHub tree items
 */
export function buildFileTree(items: Array<{ path: string; type: string; sha: string; size?: number }>): FileNode[] {
  const root: FileNode[] = [];
  const nodeMap = new Map<string, FileNode>();

  // Sort to ensure parents come before children
  const sorted = [...items].sort((a, b) => a.path.localeCompare(b.path));

  for (const item of sorted) {
    if (shouldIgnore(item.path)) continue;

    const parts = item.path.split("/");
    const name = parts[parts.length - 1];
    const node: FileNode = {
      name,
      path: item.path,
      type: item.type === "tree" ? "dir" : "file",
      sha: item.sha,
      size: item.size,
      children: item.type === "tree" ? [] : undefined,
    };

    nodeMap.set(item.path, node);

    if (parts.length === 1) {
      root.push(node);
    } else {
      const parentPath = parts.slice(0, -1).join("/");
      const parent = nodeMap.get(parentPath);
      if (parent?.children) {
        parent.children.push(node);
      }
    }
  }

  return root;
}

/**
 * Filter file tree to only show relevant directories
 */
export function filterRelevantTree(tree: FileNode[]): FileNode[] {
  return tree.filter((node) => {
    if (node.type === "dir") {
      return SCAN_DIRECTORIES.includes(node.name) || node.name === "src";
    }
    return isReactFile(node.name);
  });
}

/**
 * Find all React component files in a flat path list
 */
export function findComponentFiles(paths: string[]): string[] {
  return paths.filter(isComponentFile);
}

/**
 * Extract all className values from source code
 * Returns array of { classes, line } objects
 */
export function extractClassNamesWithLines(
  source: string
): Array<{ classes: string; line: number; col: number }> {
  const results: Array<{ classes: string; line: number; col: number }> = [];
  const lines = source.split("\n");

  lines.forEach((line, lineIndex) => {
    const regex = /className=(?:"([^"]*?)"|'([^']*?)'|`([^`]*?)`)/g;
    let match;
    while ((match = regex.exec(line)) !== null) {
      const classes = match[1] ?? match[2] ?? match[3] ?? "";
      results.push({
        classes,
        line: lineIndex + 1,
        col: match.index,
      });
    }
  });

  return results;
}

/**
 * Detect if a file is likely a page (not just a component)
 */
export function isPageFile(path: string): boolean {
  return (
    path.includes("/pages/") ||
    path.includes("/app/") ||
    path.endsWith("/page.tsx") ||
    path.endsWith("/page.jsx") ||
    path.endsWith("/index.tsx") ||
    path.endsWith("/index.jsx")
  );
}

/**
 * Get human-readable component name from file path
 */
export function getComponentName(filePath: string): string {
  const filename = filePath.split("/").pop() ?? filePath;
  return filename
    .replace(/\.(tsx|jsx|ts|js)$/, "")
    .replace(/[-_](.)/g, (_, c) => c.toUpperCase())
    .replace(/^./, (c) => c.toUpperCase());
}
