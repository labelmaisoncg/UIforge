export interface FileNode {
  name: string;
  path: string;
  type: "file" | "dir";
  children?: FileNode[];
  sha?: string;
  size?: number;
}

export interface Project {
  id: string;
  name: string;
  repoOwner: string;
  repoName: string;
  branch: string;
  description?: string;
  lastSyncedAt?: string;
  createdAt: string;
}

export interface SelectedElement {
  xpath: string;
  tagName: string;
  currentClasses: string;
  innerText?: string;
  filePath?: string;
  lineNumber?: number;
  componentName?: string;
}

export interface StyleProperties {
  // Spacing
  paddingTop?: string;
  paddingRight?: string;
  paddingBottom?: string;
  paddingLeft?: string;
  marginTop?: string;
  marginRight?: string;
  marginBottom?: string;
  marginLeft?: string;

  // Typography
  fontSize?: string;
  fontWeight?: string;
  lineHeight?: string;
  textColor?: string;
  textAlign?: string;
  letterSpacing?: string;

  // Layout
  display?: string;
  flexDirection?: string;
  justifyContent?: string;
  alignItems?: string;
  gap?: string;
  width?: string;
  height?: string;
  maxWidth?: string;

  // Visual
  backgroundColor?: string;
  borderRadius?: string;
  borderWidth?: string;
  borderColor?: string;
  shadow?: string;
  opacity?: string;
  overflow?: string;
}

export interface TailwindClassMap {
  [property: string]: string;
}

export interface ParsedComponent {
  filePath: string;
  componentName: string;
  classNames: ClassNameEntry[];
}

export interface ClassNameEntry {
  value: string;
  line: number;
  column: number;
  start: number;
  end: number;
}

export interface FileEdit {
  filePath: string;
  originalContent: string;
  newContent: string;
  description?: string;
}

export interface CommitPayload {
  projectId: string;
  message: string;
  edits: FileEdit[];
}

export interface AIImproveRequest {
  currentClasses: string;
  tagName: string;
  context?: string;
}

export interface AIImproveResponse {
  improvedClasses: string;
  explanation: string;
}
