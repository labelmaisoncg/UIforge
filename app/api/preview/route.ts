import { NextRequest, NextResponse } from "next/server";
import { DIRECT_MANIPULATION_SCRIPT } from "@/lib/directManipulationScript";

/**
 * Preview Proxy — fetches a page from the target app and injects
 * the CodePolish DOM selection + direct manipulation script (resize, drag).
 *
 * Usage: /api/preview?url=http://localhost:3001/dashboard
 *
 * The target app must be running (e.g. user's Next.js app on port 3001).
 */

/** Runs first: fixes location for React Router when loaded via proxy URL. Must run before any other script. */
const LOCATION_PATCH_SCRIPT = `
(function(){
  var p=window.location.search?new URLSearchParams(window.location.search):null;
  var targetUrl=p&&p.get('url');
  if(targetUrl){
    try{
      var u=new URL(targetUrl);
      var path=u.pathname||'/';
      var search=u.search||'';
      var hash=u.hash||'';
      var want=path+search+hash;
      window.history.replaceState({},'',want);
    }catch(e){}
  }
})();
`;

/** In nav mode: intercept link clicks and load via proxy so navigation works across all pages */
const NAV_LINK_SCRIPT = `
(function() {
  var p = new URLSearchParams(window.location.search);
  var targetUrl = p.get('url');
  if (!targetUrl) return;
  var targetOrigin;
  try { targetOrigin = new URL(targetUrl).origin; } catch (e) { return; }
  var proxyBase = window.location.origin + '/api/preview';
  document.addEventListener('click', function(e) {
    var a = e.target && e.target.closest('a');
    if (!a || !a.href || a.target === '_blank') return;
    try {
      var u = new URL(a.href);
      if (u.origin !== targetOrigin) return;
      e.preventDefault();
      e.stopPropagation();
      window.location.href = proxyBase + '?url=' + encodeURIComponent(u.href) + '&select=0';
    } catch (err) {}
  }, true);
})();
`;

// Use direct manipulation script (resize handles, bounding box, measurement overlay)
const UIFORGE_SCRIPT = DIRECT_MANIPULATION_SCRIPT;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const targetUrl = searchParams.get("url");
  const selectMode = searchParams.get("select") !== "0"; // default: inject selection script

  if (!targetUrl) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  // Validate URL for security
  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }

  // Only allow http/https, localhost or same host
  if (!["http:", "https:"].includes(parsed.protocol)) {
    return NextResponse.json({ error: "Invalid protocol" }, { status: 400 });
  }

  const fetchOpts = {
    headers: { "User-Agent": "UIForge-Preview/1.0" },
    redirect: "follow" as const,
    signal: AbortSignal.timeout(20000),
  };

  let res: Response | undefined;
  let lastErr: Error | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      res = await fetch(targetUrl, fetchOpts);
      if (res.ok || res.status === 304) break;
      lastErr = new Error(`HTTP ${res.status} ${res.statusText}`);
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
    }
    if (attempt < 3) await new Promise((r) => setTimeout(r, 1500));
  }

  if (!res) {
    const msg = lastErr?.message ?? "Connection failed";
    return new NextResponse(
      `Preview failed: ${msg}. The dev server may still be starting.`,
      { status: 502, headers: { "Content-Type": "text/plain" } }
    );
  }

  if (!res.ok && res.status !== 304) {
    return new NextResponse(
      `Preview unavailable: ${res.status} ${res.statusText}. Make sure your app is running.`,
      { status: 502, headers: { "Content-Type": "text/plain" } }
    );
  }

  try {
    const html = await res.text();

    // Base tag MUST be first in <head> so /@vite/client, /_next/* etc. resolve to target origin
    const baseTag = `<base href="${parsed.origin}/">`;
    // Location patch MUST run before any other script so React Router sees the correct path
    const locationPatchTag = `<script>${LOCATION_PATCH_SCRIPT}<\/script>`;
    const uiforgeTag = selectMode ? `<script>${UIFORGE_SCRIPT}<\/script>` : "";
    const navLinkTag = !selectMode ? `<script>${NAV_LINK_SCRIPT}<\/script>` : "";

    let modified = html;
    // Location patch: inject as first element (before <head>) so it runs before ANY script
    const htmlMatch = modified.match(/<html(\s[^>]*)?>/i);
    if (htmlMatch) {
      modified = modified.replace(htmlMatch[0], htmlMatch[0] + locationPatchTag);
    } else {
      const headMatch2 = modified.match(/<head(\s[^>]*)?>/i);
      if (headMatch2) modified = modified.replace(headMatch2[0], headMatch2[0] + locationPatchTag);
    }
    // Base tag first in head
    const headMatch = modified.match(/<head(\s[^>]*)?>/i);
    if (headMatch) {
      modified = modified.replace(headMatch[0], headMatch[0] + baseTag);
    }
    const injectBeforeHead = navLinkTag + uiforgeTag;
    if (injectBeforeHead) {
      if (modified.includes("</head>")) {
        modified = modified.replace("</head>", `${injectBeforeHead}</head>`);
      } else if (modified.includes("<body")) {
        modified = modified.replace(/<body([^>]*)>/, `<body$1>${injectBeforeHead}`);
      } else {
        modified = modified + injectBeforeHead;
      }
    }

    return new NextResponse(modified, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-Frame-Options": "SAMEORIGIN",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return new NextResponse(
      `Preview failed: ${msg}. Is your app running?`,
      { status: 502, headers: { "Content-Type": "text/plain" } }
    );
  }
}
