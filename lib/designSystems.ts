/**
 * Preset Design Systems
 * One-click apply a complete design token set to an element's classes.
 */

export interface DesignSystemPreset {
  id: string;
  name: string;
  description: string;
  accent: string; // CSS color for the preview swatch
  tokens: {
    button?: string;
    card?: string;
    input?: string;
    badge?: string;
    hero?: string;
    nav?: string;
  };
}

export const DESIGN_SYSTEMS: DesignSystemPreset[] = [
  {
    id: "modern-saas",
    name: "Modern SaaS",
    description: "Clean, indigo-based. Like Linear or Vercel.",
    accent: "#6366f1",
    tokens: {
      button: "px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2",
      card:   "bg-white border border-gray-200 rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow",
      input:  "w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent placeholder:text-gray-400",
      badge:  "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700",
      hero:   "min-h-screen flex flex-col items-center justify-center text-center px-4 bg-gradient-to-b from-white to-gray-50",
      nav:    "flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-white sticky top-0 z-10",
    },
  },
  {
    id: "dark-pro",
    name: "Dark Pro",
    description: "Dark, minimal, premium feel. Like Raycast or Framer.",
    accent: "#a78bfa",
    tokens: {
      button: "px-4 py-2 bg-violet-500 hover:bg-violet-600 text-white text-sm font-semibold rounded-lg transition-all duration-150 shadow-lg shadow-violet-500/25",
      card:   "bg-zinc-900 border border-zinc-800 rounded-2xl p-6 hover:border-zinc-700 transition-colors",
      input:  "w-full px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-violet-500 placeholder:text-zinc-500",
      badge:  "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-violet-500/10 text-violet-300 border border-violet-500/20",
      hero:   "min-h-screen flex flex-col items-center justify-center text-center px-4 bg-zinc-950",
      nav:    "flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-950 sticky top-0 z-10 backdrop-blur",
    },
  },
  {
    id: "startup-green",
    name: "Startup Green",
    description: "Energetic, growth-focused. Like Stripe or Wise.",
    accent: "#10b981",
    tokens: {
      button: "px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold rounded-xl shadow-sm shadow-emerald-500/30 transition-all duration-150",
      card:   "bg-white border border-emerald-100 rounded-2xl p-6 shadow-sm hover:shadow-lg hover:border-emerald-200 transition-all",
      input:  "w-full px-4 py-2.5 border-2 border-gray-200 rounded-xl text-sm focus:outline-none focus:border-emerald-400 placeholder:text-gray-400 transition-colors",
      badge:  "inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700",
      hero:   "min-h-screen flex flex-col items-center justify-center text-center px-4 bg-gradient-to-br from-emerald-50 via-white to-teal-50",
      nav:    "flex items-center justify-between px-6 py-4 bg-white border-b border-gray-100 sticky top-0 z-10",
    },
  },
  {
    id: "brutal",
    name: "Neo-Brutal",
    description: "Bold borders, high contrast. Trending in 2025.",
    accent: "#fbbf24",
    tokens: {
      button: "px-4 py-2 bg-yellow-400 text-black text-sm font-black border-2 border-black rounded shadow-[2px_2px_0px_black] hover:shadow-none hover:translate-x-0.5 hover:translate-y-0.5 transition-all duration-100",
      card:   "bg-white border-2 border-black rounded-lg p-5 shadow-[4px_4px_0px_black]",
      input:  "w-full px-3 py-2 border-2 border-black rounded text-sm font-medium focus:outline-none focus:ring-0 focus:border-yellow-400 bg-white",
      badge:  "inline-flex items-center px-2.5 py-0.5 rounded text-xs font-black border-2 border-black bg-yellow-400",
      hero:   "min-h-screen flex flex-col items-center justify-center text-center px-4 bg-yellow-50",
      nav:    "flex items-center justify-between px-6 py-4 border-b-2 border-black bg-white sticky top-0 z-10",
    },
  },
  {
    id: "glass",
    name: "Glassmorphism",
    description: "Frosted glass, blur effects. Visually stunning.",
    accent: "#38bdf8",
    tokens: {
      button: "px-4 py-2 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 text-white text-sm font-semibold rounded-xl transition-all duration-200 shadow-lg",
      card:   "bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-6 shadow-xl",
      input:  "w-full px-3 py-2.5 bg-white/10 backdrop-blur border border-white/20 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-sky-400 placeholder:text-white/40",
      badge:  "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/10 backdrop-blur text-sky-300 border border-white/20",
      hero:   "min-h-screen flex flex-col items-center justify-center text-center px-4 bg-gradient-to-br from-sky-900 via-indigo-900 to-purple-900",
      nav:    "flex items-center justify-between px-6 py-4 bg-white/5 backdrop-blur-xl border-b border-white/10 sticky top-0 z-10",
    },
  },
];

/**
 * Detect element type from its Tailwind classes + tag name (maps to design token key)
 */
export function detectTokenKey(
  tagName: string,
  classes: string
): keyof DesignSystemPreset["tokens"] | null {
  const c = classes.toLowerCase();
  const t = tagName.toLowerCase();

  if (t === "button" || (t === "a" && c.includes("px-"))) return "button";
  if (t === "input" || t === "textarea" || t === "select") return "input";
  if (c.includes("hero") || (c.includes("min-h-screen") && c.includes("flex"))) return "hero";
  if (t === "nav" || c.includes("navbar") || c.includes("justify-between") && c.includes("sticky")) return "nav";
  if (c.includes("rounded-full") && c.includes("text-xs")) return "badge";
  if (c.includes("rounded") && (c.includes("shadow") || c.includes("border")) && c.includes("p-")) return "card";

  return null;
}
