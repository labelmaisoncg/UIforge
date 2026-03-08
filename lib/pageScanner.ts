/**
 * Page Scanner
 *
 * Detects pages from any React/Next.js/Remix/Vite project automatically.
 * Supports: Next.js App Router, Next.js Pages Router, Remix, CRA, Vite,
 *           and any project using views/, screens/, routes/ conventions.
 */

export interface DetectedPage {
  id: string;          // slug — e.g. "dashboard"
  label: string;       // Human name — e.g. "Dashboard"
  filePath: string;    // Internal path — never shown in UI
  route: string;       // URL path — e.g. "/" or "/dashboard"
  framework: "nextjs-app" | "nextjs-pages" | "remix" | "react";
  icon: string;        // emoji icon
}

// Map common route segments → friendly names + icons
const PAGE_LABELS: Record<string, { label: string; icon: string }> = {
  index:        { label: "Homepage",    icon: "🏠" },
  home:         { label: "Homepage",    icon: "🏠" },
  main:         { label: "Homepage",    icon: "🏠" },
  app:          { label: "App",         icon: "🏠" },
  root:         { label: "Homepage",    icon: "🏠" },
  login:        { label: "Login",       icon: "🔐" },
  signin:       { label: "Login",       icon: "🔐" },
  "sign-in":    { label: "Login",       icon: "🔐" },
  signup:       { label: "Sign Up",     icon: "✨" },
  register:     { label: "Sign Up",     icon: "✨" },
  "sign-up":    { label: "Sign Up",     icon: "✨" },
  dashboard:    { label: "Dashboard",   icon: "📊" },
  admin:        { label: "Admin",       icon: "🛡️" },
  settings:     { label: "Settings",    icon: "⚙️" },
  preferences:  { label: "Settings",    icon: "⚙️" },
  pricing:      { label: "Pricing",     icon: "💳" },
  profile:      { label: "Profile",     icon: "👤" },
  account:      { label: "Account",     icon: "👤" },
  user:         { label: "User",        icon: "👤" },
  onboarding:   { label: "Onboarding",  icon: "🚀" },
  welcome:      { label: "Welcome",     icon: "👋" },
  about:        { label: "About",       icon: "ℹ️" },
  contact:      { label: "Contact",     icon: "✉️" },
  landing:      { label: "Landing",     icon: "🏠" },
  blog:         { label: "Blog",        icon: "📝" },
  post:         { label: "Blog Post",   icon: "📝" },
  docs:         { label: "Docs",        icon: "📚" },
  documentation:{ label: "Docs",        icon: "📚" },
  help:         { label: "Help",        icon: "❓" },
  support:      { label: "Support",     icon: "💬" },
  checkout:     { label: "Checkout",    icon: "🛒" },
  cart:         { label: "Cart",        icon: "🛒" },
  shop:         { label: "Shop",        icon: "🛍️" },
  products:     { label: "Products",    icon: "📦" },
  product:      { label: "Product",     icon: "📦" },
  success:      { label: "Success",     icon: "✅" },
  error:        { label: "Error",       icon: "⚠️" },
  "not-found":  { label: "Not Found",   icon: "🔍" },
  "404":        { label: "Not Found",   icon: "🔍" },
  search:       { label: "Search",      icon: "🔍" },
  explore:      { label: "Explore",     icon: "🗺️" },
  feed:         { label: "Feed",        icon: "📰" },
  notifications:{ label: "Notifications",icon: "🔔" },
  inbox:        { label: "Inbox",       icon: "📬" },
  messages:     { label: "Messages",    icon: "💬" },
  analytics:    { label: "Analytics",   icon: "📈" },
  reports:      { label: "Reports",     icon: "📊" },
  team:         { label: "Team",        icon: "👥" },
  members:      { label: "Members",     icon: "👥" },
  projects:     { label: "Projects",    icon: "📁" },
  tasks:        { label: "Tasks",       icon: "✅" },
};

function slugToLabel(slug: string): { label: string; icon: string } {
  const known = PAGE_LABELS[slug.toLowerCase()];
  if (known) return known;
  // Convert kebab-case to Title Case
  const label = slug
    .replace(/([A-Z])/g, " $1")  // camelCase → words
    .replace(/[-_]/g, " ")        // kebab/snake → spaces
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return { label, icon: "📄" };
}

// Next.js special files (not pages)
const SKIP_FILENAMES = new Set([
  "layout", "_app", "_document", "_error",
  "loading", "error", "not-found", "global-error",
  "template", "default", "middleware", "instrumentation",
  "sitemap", "robots", "manifest", "opengraph-image",
  "favicon", "icon", "apple-icon",
]);

// Directories that should never contain pages
const SKIP_DIRS = new Set([
  "components", "component", "ui", "shared",
  "lib", "libs", "library",
  "hooks", "hook",
  "utils", "util", "helpers", "helper",
  "styles", "style", "css",
  "types", "type", "interfaces", "interface",
  "api", "actions", "action",
  "store", "stores", "redux", "zustand",
  "context", "contexts", "providers", "provider",
  "assets", "public", "static", "images", "img", "icons", "fonts",
  "config", "configs", "configuration",
  "tests", "test", "__tests__", "spec", "specs", "__mocks__",
  "node_modules", ".next", "dist", "build", "out",
  "constants", "constant", "data", "fixtures",
  "middleware", "middlewares",
  "services", "service",
  "validators", "validator",
]);

// ─── App Router (Next.js) ─────────────────────────────────

function appRouterPath(pathInsideApp: string): { slug: string; route: string } | null {
  if (!pathInsideApp.match(/^(.+\/)?page\.(tsx|jsx|ts|js)$/)) return null;

  const parts = pathInsideApp.split("/");
  parts.pop(); // remove "page.tsx"

  // Skip dynamic [segments], (route-groups), @slots, _ private folders
  const meaningful = parts.filter(
    (s) => !s.startsWith("[") && !s.startsWith("(") && !s.startsWith("@") && !s.startsWith("_")
  );

  const slug = meaningful.length === 0 ? "index" : meaningful[meaningful.length - 1].toLowerCase();
  const route = meaningful.length === 0 ? "/" : "/" + meaningful.join("/");
  return { slug, route };
}

// ─── Pages Router (Next.js) ──────────────────────────────

function pagesRouterPath(pathInsidePages: string): { slug: string; route: string } | null {
  const ext = pathInsidePages.match(/\.(tsx|jsx|ts|js)$/);
  if (!ext) return null;

  const withoutExt = pathInsidePages.slice(0, -ext[0].length);
  const parts = withoutExt.split("/");
  const filename = parts[parts.length - 1];

  if (SKIP_FILENAMES.has(filename)) return null;
  if (parts.some((p) => SKIP_DIRS.has(p))) return null;
  if (filename.startsWith("[") || filename.startsWith("_")) return null;

  let slug: string;
  let route: string;
  if (filename === "index") {
    slug = parts.length === 1 ? "index" : parts[parts.length - 2].toLowerCase();
    route = parts.length === 1 ? "/" : "/" + parts.slice(0, -1).join("/");
  } else {
    slug = filename.toLowerCase();
    route = "/" + withoutExt.replace(/\/index$/, "").replace(/^\//, "") || "/";
  }
  return { slug, route };
}

// ─── Generic page directories (views/, screens/, routes/, pages/) ──

/**
 * Directories whose direct children are considered pages.
 * Multiple entries for the same dir are tried in order — first non-null slug wins.
 */
const PAGE_DIRS = [
  { dir: "app",      framework: "nextjs-app"   as const, handler: "app" },
  { dir: "pages",    framework: "nextjs-pages" as const, handler: "pages" },
  { dir: "routes",   framework: "remix"        as const, handler: "routes" },
  { dir: "views",    framework: "react"        as const, handler: "generic" },
  { dir: "screens",  framework: "react"        as const, handler: "generic" },
  { dir: "Pages",    framework: "react"        as const, handler: "generic" },
  { dir: "Views",    framework: "react"        as const, handler: "generic" },
  { dir: "Screens",  framework: "react"        as const, handler: "generic" },
  // Fallback: treat app/ as generic when Next.js App Router didn't match
  // (e.g. Vite projects using src/app/ as their source folder)
  { dir: "app",      framework: "react"        as const, handler: "generic" },
];

function genericPagePath(pathInsideDir: string): { slug: string; route: string } | null {
  const ext = pathInsideDir.match(/\.(tsx|jsx|ts|js)$/);
  if (!ext) return null;

  const withoutExt = pathInsideDir.slice(0, -ext[0].length);
  const parts = withoutExt.split("/");
  const filename = parts[parts.length - 1];

  if (SKIP_FILENAMES.has(filename.toLowerCase())) return null;
  if (parts.some((p) => SKIP_DIRS.has(p.toLowerCase()))) return null;
  if (filename.startsWith("[") || filename.startsWith("_")) return null;
  if (!/^[A-Za-z]/.test(filename)) return null;

  let slug: string;
  let route: string;
  if (filename.toLowerCase() === "index") {
    slug = parts.length === 1 ? "index" : parts[parts.length - 2].toLowerCase();
    route = parts.length === 1 ? "/" : "/" + parts.slice(0, -1).join("/");
  } else {
    const withoutPageSuffix = filename.replace(/Page$/i, "").replace(/View$/i, "").replace(/Screen$/i, "");
    slug = withoutPageSuffix.toLowerCase() || filename.toLowerCase();
    route = "/" + slug;
  }
  if (["app", "root", "main", "home"].includes(slug)) return { slug: "index", route: "/" };
  return { slug, route };
}

// ─── Remix routes ─────────────────────────────────────────

function remixRoutePath(pathInsideRoutes: string): { slug: string; route: string } | null {
  const ext = pathInsideRoutes.match(/\.(tsx|jsx|ts|js)$/);
  if (!ext) return null;

  const withoutExt = pathInsideRoutes.slice(0, -ext[0].length);
  const parts = withoutExt.split("/");
  const filename = parts[parts.length - 1];

  let slug: string;
  let route: string;
  if (filename.startsWith("_")) {
    const clean = filename.slice(1);
    slug = clean === "index" || clean === "" ? "index" : clean.toLowerCase();
    route = slug === "index" ? "/" : "/" + slug;
  } else {
    const segments = filename.split(".");
    const last = segments[segments.length - 1];
    slug = last === "route" || last === "index"
      ? (segments.length > 1 ? segments[segments.length - 2].toLowerCase() : "index")
      : last.toLowerCase();
    route = slug === "index" ? "/" : "/" + slug;
  }
  return { slug, route };
}

// ─── Main export ──────────────────────────────────────────

/**
 * From a flat list of repo file paths, extract detected pages.
 * Works with Next.js (App + Pages Router), Remix, CRA, Vite, and any
 * React project using views/, screens/, or pages/ conventions.
 */
export function detectPages(filePaths: string[]): DetectedPage[] {
  const seen = new Map<string, DetectedPage>();

  // Priority: nextjs-app > nextjs-pages > remix > react
  const FRAMEWORK_PRIORITY: Record<DetectedPage["framework"], number> = {
    "nextjs-app": 4, "nextjs-pages": 3, "remix": 2, "react": 1,
  };

  function addPage(slug: string, rawPath: string, framework: DetectedPage["framework"], route: string) {
    const existing = seen.get(slug);
    if (existing && FRAMEWORK_PRIORITY[existing.framework] >= FRAMEWORK_PRIORITY[framework]) return;
    const { label, icon } = slugToLabel(slug);
    seen.set(slug, { id: slug, label, filePath: rawPath, route, framework, icon });
  }

  for (const rawPath of filePaths) {
    // Only source files
    if (!rawPath.match(/\.(tsx|jsx|ts|js)$/)) continue;
    // Skip tests, stories, type-only files
    if (/\.(test|spec|stories|d)\.(tsx?|jsx?)$/.test(rawPath)) continue;
    // Skip common non-page paths
    if (/node_modules|\.next|\/dist\/|\/build\/|\/out\//.test(rawPath)) continue;

    // Normalise: strip leading ./ or / and src/ prefix
    const path = rawPath.replace(/^\.?\//, "").replace(/^src\//, "");

    // Try each known page directory — continue through all entries even if prefix
    // matches but slug is null (allows "app/" to be tried as both nextjs-app and generic)
    let matched = false;
    for (const { dir, framework, handler } of PAGE_DIRS) {
      const prefix = dir + "/";
      if (!path.startsWith(prefix)) continue;
      const inside = path.slice(prefix.length);
      if (!inside) continue;

      let result: { slug: string; route: string } | null = null;
      if (handler === "app")         result = appRouterPath(inside);
      else if (handler === "pages")  result = pagesRouterPath(inside);
      else if (handler === "routes") result = remixRoutePath(inside);
      else                           result = genericPagePath(inside);

      if (result) {
        addPage(result.slug, rawPath, framework, result.route);
        matched = true;
        break;
      }
      // slug was null for this handler — keep trying next PAGE_DIRS entry
    }

    // Fallback: App.tsx / App.jsx anywhere (SPA root) → homepage
    if (!matched) {
      const basename = rawPath.replace(/^.*\//, "");
      if (/^App\.(tsx|jsx)$/.test(basename)) {
        addPage("index", rawPath, "react", "/");
      }
    }
  }

  const result = Array.from(seen.values());

  // Sort: homepage first, then alphabetically by label
  return result.sort((a, b) => {
    if (a.id === "index") return -1;
    if (b.id === "index") return 1;
    return a.label.localeCompare(b.label);
  });
}
