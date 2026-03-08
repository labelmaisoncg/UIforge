/**
 * JSX → HTML Renderer
 *
 * Converts a React/Next.js component source into renderable HTML
 * that can be displayed in an iframe with Tailwind CDN.
 *
 * Strategy:
 * 1. Strip TypeScript types, imports, exports
 * 2. Extract the JSX return block
 * 3. Convert JSX attributes to HTML equivalents
 * 4. Inject data-pf-* attributes for element identification
 * 5. Wrap in full HTML document with Tailwind CDN
 */

// ─── Attribute conversions ─────────────────────────────────
const JSX_TO_HTML_ATTRS: Record<string, string> = {
  className:    "class",
  htmlFor:      "for",
  tabIndex:     "tabindex",
  readOnly:     "readonly",
  autoComplete: "autocomplete",
  autoFocus:    "autofocus",
  crossOrigin:  "crossorigin",
  encType:      "enctype",
  formAction:   "formaction",
  maxLength:    "maxlength",
  minLength:    "minlength",
  colSpan:      "colspan",
  rowSpan:      "rowspan",
  viewBox:      "viewBox", // SVG keeps camelCase
};

// Tags that are valid HTML (not React components)
const HTML_TAGS = new Set([
  "a","abbr","address","article","aside","audio","b","blockquote","body","br",
  "button","canvas","caption","cite","code","col","colgroup","data","datalist",
  "dd","del","details","dfn","dialog","div","dl","dt","em","embed","fieldset",
  "figcaption","figure","footer","form","h1","h2","h3","h4","h5","h6","head",
  "header","hr","html","i","iframe","img","input","ins","kbd","label","legend",
  "li","link","main","map","mark","menu","meta","meter","nav","noscript","object",
  "ol","optgroup","option","output","p","picture","pre","progress","q","rp","rt",
  "ruby","s","samp","script","section","select","small","source","span","strong",
  "style","sub","summary","sup","table","tbody","td","template","textarea","tfoot",
  "th","thead","time","title","tr","track","u","ul","var","video","wbr",
  "path","svg","rect","circle","line","polyline","polygon","g","defs","use",
]);

// ─── Transformations ───────────────────────────────────────

function removeImports(src: string): string {
  return src.replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"]\s*;?\s*$/gm, "");
}

function removeTypeAnnotations(src: string): string {
  // Remove TypeScript interface/type declarations
  src = src.replace(/^(export\s+)?(interface|type)\s+\w+[\s\S]*?^}/gm, "");
  // Remove : Type on function params and variables
  src = src.replace(/:\s*(string|number|boolean|React\.FC|ReactNode|JSX\.Element|void|never|any|unknown)[^,)=]*/g, "");
  // Remove <Type> generics in function calls that aren't JSX
  src = src.replace(/\w+<[A-Z][a-zA-Z,\s<>[\]|&?]+>/g, (m) =>
    HTML_TAGS.has(m.split("<")[0].toLowerCase()) ? m : m.split("<")[0]
  );
  return src;
}

function extractJSXReturn(src: string): string {
  // Find ALL "return (" blocks and pick the largest one
  // (early returns are typically small; the main render is the biggest)
  const candidates: string[] = [];

  // Match all `return (` ... `)` blocks using a simple paren-balancing walk
  let i = 0;
  while (i < src.length) {
    const idx = src.indexOf("return", i);
    if (idx === -1) break;

    // Skip if "return" is part of a word (e.g. "notreturn")
    const before = src[idx - 1];
    if (before && /\w/.test(before)) { i = idx + 6; continue; }

    // Advance past "return" + optional whitespace
    let j = idx + 6;
    while (j < src.length && /\s/.test(src[j])) j++;

    if (src[j] !== "(") { i = idx + 6; continue; }
    j++; // skip "("

    // Balance parens
    let depth = 1;
    const start = j;
    while (j < src.length && depth > 0) {
      if (src[j] === "(") depth++;
      else if (src[j] === ")") depth--;
      j++;
    }
    const inner = src.slice(start, j - 1).trim();
    if (inner.startsWith("<")) candidates.push(inner);
    i = j;
  }

  if (candidates.length > 0) {
    // Return the largest candidate (main render block)
    return candidates.reduce((a, b) => (a.length >= b.length ? a : b));
  }

  // Fallback: return self-closing or simple JSX
  const simpleReturn = src.match(/return\s+((?:<[\s\S]+>[\s\S]*<\/[\s\S]+>|<[\s\S]+\/>))/m);
  if (simpleReturn?.[1]) return simpleReturn[1].trim();

  // Last resort: find first tag
  const firstTag = src.indexOf("<");
  if (firstTag !== -1) {
    return src.slice(firstTag).replace(/\n[};]\s*$/, "").trim();
  }

  return "<div>Could not render component</div>";
}

function convertAttributes(jsx: string): string {
  let html = jsx;

  // Convert known JSX attrs → HTML attrs
  for (const [jsxAttr, htmlAttr] of Object.entries(JSX_TO_HTML_ATTRS)) {
    html = html.replace(new RegExp(`\\b${jsxAttr}=`, "g"), `${htmlAttr}=`);
  }

  // Remove event handlers: onClick={...} onXxx={...}
  html = html.replace(/\s+on[A-Z][a-zA-Z]*=\{[^}]*\}/g, "");
  html = html.replace(/\s+on[A-Z][a-zA-Z]*=\{[\s\S]*?\}/g, "");

  // Remove ref={...}
  html = html.replace(/\s+ref=\{[^}]*\}/g, "");

  // Remove key={...} (React internal)
  html = html.replace(/\s+key=\{[^}]*\}/g, "");

  // Convert style={{ key: value }} → style="key: value"
  html = html.replace(/style=\{\{([^}]*)\}\}/g, (_, inner) => {
    const cssStr = inner
      .split(",")
      .map((pair: string) => {
        const [k, v] = pair.split(":").map((s: string) => s.trim().replace(/['"`]/g, ""));
        if (!k || !v) return "";
        const cssKey = k.replace(/([A-Z])/g, "-$1").toLowerCase();
        return `${cssKey}: ${v}`;
      })
      .filter(Boolean)
      .join("; ");
    return `style="${cssStr}"`;
  });

  // Convert boolean attrs: disabled={true} → disabled
  html = html.replace(/(\w+)=\{true\}/g, "$1");
  html = html.replace(/(\w+)=\{false\}/g, "");

  // Convert string attrs: href={`...`} or href={"..."} → href="..."
  html = html.replace(/=\{`([^`]*)`\}/g, '="$1"');
  html = html.replace(/=\{"([^"]*)"\}/g, '="$1"');
  html = html.replace(/=\{'([^']*)'\}/g, "='$1'");

  return html;
}

function handleReactComponents(jsx: string): string {
  let html = jsx;

  // Self-closing React components: <Component /> or <Component prop="x" />
  html = html.replace(/<([A-Z][a-zA-Z]*)[^>]*\/>/g, (match, name) => {
    // Replace with a div placeholder with the component name
    return `<div data-component="${name}" class="border border-dashed border-gray-200 rounded p-2 text-xs text-gray-400 text-center">[${name}]</div>`;
  });

  // Opening React components: <Component> ... </Component>
  html = html.replace(/<([A-Z][a-zA-Z]*)(\s[^>]*)?>[\s\S]*?<\/\1>/g, (match, name, attrs) => {
    // Extract class if present for passthrough
    const classMatch = attrs?.match(/class(?:Name)?="([^"]+)"/);
    const cls = classMatch ? ` class="${classMatch[1]}"` : "";
    // Replace component wrapper with a div and keep children roughly
    const inner = match.replace(/<[A-Z][a-zA-Z]*[^>]*>/, "").replace(/<\/[A-Z][a-zA-Z]*>$/, "");
    return `<div data-component="${name}"${cls}>${inner}</div>`;
  });

  return html;
}

function handleJSXExpressions(jsx: string): string {
  let html = jsx;

  // {/* comments */} → remove
  html = html.replace(/\{\/\*[\s\S]*?\*\/\}/g, "");

  // Conditional: {condition && <element>} → keep the element part approximately
  html = html.replace(/\{[^}]*&&\s*([\s\S]*?)\}/g, (_, element) => {
    if (element.trim().startsWith("<")) return element.trim();
    return "";
  });

  // Ternary: {cond ? <a> : <b>} → keep first branch
  html = html.replace(/\{[^{}]*\?\s*(<[^}]+>)\s*:\s*[^}]*\}/g, "$1");

  // Array map: {items.map(...)} → show sample items
  html = html.replace(/\{[\s\S]*?\.map\s*\([\s\S]*?\)\s*\}/g, (match) => {
    // Extract the JSX template inside the map
    const jsxMatch = match.match(/return\s+\(([\s\S]+?)\)\s*;/) ||
                     match.match(/=>\s*\(([\s\S]+?)\)\s*\)/) ||
                     match.match(/=>\s*(<[^)]+>)/);
    if (jsxMatch) {
      // Render 3 sample items
      return jsxMatch[1].repeat(3);
    }
    return "<!-- list -->";
  });

  // Simple string expressions: {variable} → variable name
  html = html.replace(/\{([a-zA-Z_][a-zA-Z0-9_.]*)\}/g, (_, name) => {
    // Convert camelCase to readable: userName → User Name
    return name.replace(/([A-Z])/g, " $1").replace(/\./g, " · ").trim();
  });

  // String template literals: {`text ${var}`} → text
  html = html.replace(/\{`([^`]*)`\}/g, "$1");

  // Remove remaining complex expressions
  html = html.replace(/\{[^<>{}]*\}/g, "");

  return html;
}

function injectSelectionAttributes(jsx: string): string {
  // Inject data-pf-id on every HTML element that has a class attribute
  // This is used by the selection overlay script
  let counter = 0;
  return jsx.replace(/<([a-z][a-zA-Z0-9]*)((?:\s[^>]*)?)(\/?>)/g, (match, tag, attrs, close) => {
    if (!HTML_TAGS.has(tag)) return match;
    // Only inject on elements with class (those are editable)
    if (!attrs.includes('class="') && !attrs.includes("class='")) return match;

    const classMatch = attrs.match(/class="([^"]*)"/);
    const classes = classMatch?.[1] ?? "";
    const id = `pf-${++counter}`;

    return `<${tag}${attrs} data-pf-id="${id}" data-pf-classes="${classes.replace(/"/g, "&quot;")}"${close}`;
  });
}

// ─── Main export ───────────────────────────────────────────

export function jsxToHtml(source: string, filePath: string): string {
  let processed = source;

  processed = removeImports(processed);
  processed = removeTypeAnnotations(processed);

  const jsxReturn = extractJSXReturn(processed);
  let html = jsxReturn;

  html = convertAttributes(html);
  html = handleReactComponents(html);
  html = handleJSXExpressions(html);
  html = injectSelectionAttributes(html);

  return wrapInDocument(html, filePath);
}

function wrapInDocument(body: string, filePath: string): string {
  // Detect dark mode (if source contains dark: classes or bg-gray-900/zinc-900)
  const isDark = body.includes("bg-gray-900") || body.includes("bg-zinc-900") ||
                 body.includes("bg-slate-900") || body.includes("bg-neutral-900") ||
                 body.includes("dark:bg");

  return `<!DOCTYPE html>
<html lang="en" class="${isDark ? "dark" : ""}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script>(function(){var w=console.warn;console.warn=function(m){if(typeof m==='string'&&m.includes('cdn.tailwindcss.com should not be used'))return;w.apply(console,arguments);};})();</script>
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: { extend: {} }
    }
  </script>
  <style>
    /* Reset */
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }

    /* Selection overlay */
    [data-pf-id] { position: relative; cursor: pointer !important; }

    .pf-hover-ring {
      outline: 2px dashed rgba(99,102,241,0.6) !important;
      outline-offset: 2px !important;
    }
    .pf-selected-ring {
      outline: 2px solid #6366f1 !important;
      outline-offset: 2px !important;
    }

    /* Label badge on selected element */
    [data-pf-id].pf-selected::before {
      content: attr(data-pf-tag);
      position: absolute;
      top: -20px;
      left: 0;
      background: #6366f1;
      color: white;
      font-size: 10px;
      font-family: monospace;
      padding: 1px 6px;
      border-radius: 3px;
      z-index: 9999;
      white-space: nowrap;
      pointer-events: none;
    }

    /* Component placeholders */
    [data-component] {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 32px;
      background: repeating-linear-gradient(
        45deg, transparent, transparent 4px,
        rgba(99,102,241,0.05) 4px, rgba(99,102,241,0.05) 8px
      );
      border: 1px dashed rgba(99,102,241,0.3);
      border-radius: 6px;
      color: #94a3b8;
      font-size: 11px;
      font-family: monospace;
    }
  </style>
</head>
<body class="${isDark ? "bg-gray-950 text-white" : "bg-white text-gray-900"}">

${body}

<script>
  // ── PageForge Selection Engine ──────────────────────────
  let hoveredEl = null;
  let selectedEl = null;

  // Annotate each element with its tag name for the badge
  document.querySelectorAll('[data-pf-id]').forEach(el => {
    el.setAttribute('data-pf-tag', '<' + el.tagName.toLowerCase() + '>');
  });

  document.addEventListener('mouseover', function(e) {
    const target = e.target.closest('[data-pf-id]');
    if (hoveredEl && hoveredEl !== selectedEl) {
      hoveredEl.classList.remove('pf-hover-ring');
    }
    if (target && target !== selectedEl) {
      target.classList.add('pf-hover-ring');
      hoveredEl = target;
    }
  });

  document.addEventListener('mouseout', function(e) {
    const target = e.target.closest('[data-pf-id]');
    if (target && target !== selectedEl) {
      target.classList.remove('pf-hover-ring');
    }
  });

  document.addEventListener('click', function(e) {
    const target = e.target.closest('[data-pf-id]');
    if (!target) return;
    e.stopPropagation();

    // Deselect previous
    if (selectedEl) {
      selectedEl.classList.remove('pf-selected-ring', 'pf-selected');
    }

    // Select new
    target.classList.add('pf-selected-ring', 'pf-selected');
    target.classList.remove('pf-hover-ring');
    selectedEl = target;

    // className on SVG elements is SVGAnimatedString (not a plain string) — always use the attribute
    var rawClass = target.getAttribute('data-pf-classes');
    if (rawClass === null) {
      var cn = target.className;
      rawClass = (cn && typeof cn === 'object' && 'baseVal' in cn) ? cn.baseVal : String(cn || '');
    }
    var tag = target.tagName.toLowerCase();

    window.parent.postMessage({
      type: 'PF_ELEMENT_SELECTED',
      id: target.getAttribute('data-pf-id'),
      tagName: tag,
      classes: rawClass,
      rect: target.getBoundingClientRect().toJSON(),
    }, '*');
  });

  // ── Receive class updates from parent ─────────────────
  window.addEventListener('message', function(e) {
    if (e.data?.type === 'PF_UPDATE_CLASSES') {
      const { id, newClasses } = e.data;
      const el = document.querySelector('[data-pf-id="' + id + '"]');
      if (!el) return;

      // Remove all current Tailwind classes and apply new ones
      const oldClasses = (el.getAttribute('data-pf-classes') || '').split(' ').filter(Boolean);
      oldClasses.forEach(c => el.classList.remove(c));
      const newArr = newClasses.split(' ').filter(Boolean);
      newArr.forEach(c => el.classList.add(c));

      // Keep selection rings
      el.classList.add('pf-selected-ring', 'pf-selected');
      el.setAttribute('data-pf-classes', newClasses);
    }

    if (e.data?.type === 'PF_DESELECT') {
      if (selectedEl) {
        selectedEl.classList.remove('pf-selected-ring', 'pf-selected');
        selectedEl = null;
      }
    }
  });
</script>

</body>
</html>`;
}
