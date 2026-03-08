"use client";

import { useEditorStore } from "@/hooks/useEditorStore";
import {
  classesToStyleProperties,
  applyStylesToClassString,
  updateClassNameInSource,
  parseClassString,
} from "@/lib/tailwindParser";
import { useCallback, useMemo, useState } from "react";
import {
  Paintbrush, Type, Layout, Box, Wand2, Sparkles,
  Copy, Clipboard, Monitor, Tablet, Smartphone,
  Loader2, Palette, Zap, Move, Layers,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { DESIGN_SYSTEMS, detectTokenKey } from "@/lib/designSystems";
import { useStyleClipboard } from "@/hooks/useClipboard";
import { useToast } from "@/components/ui/use-toast";

// ─── Constants ────────────────────────────────────────────────────────────────
const SPACING = ["0","0.5","1","1.5","2","2.5","3","4","5","6","8","10","12","14","16","20","24","32","40","48","64","px","auto"];
const FONT_SIZES = ["xs","sm","base","lg","xl","2xl","3xl","4xl","5xl","6xl","7xl"];
const FONT_WEIGHTS = ["thin","extralight","light","normal","medium","semibold","bold","extrabold","black"];
const LINE_HEIGHTS = ["none","tight","snug","normal","relaxed","loose","3","4","5","6","7","8","9","10"];
const RADII = ["none","sm","DEFAULT","md","lg","xl","2xl","3xl","full"];
const SHADOWS = ["none","sm","DEFAULT","md","lg","xl","2xl","inner"];
const COLORS = ["slate","gray","zinc","neutral","stone","red","orange","amber","yellow","lime","green","emerald","teal","cyan","sky","blue","indigo","violet","purple","fuchsia","pink","rose","white","black","transparent"];
const SHADES = ["50","100","200","300","400","500","600","700","800","900","950"];
const DISPLAY = ["block","inline-block","inline","flex","inline-flex","grid","hidden"];
const FLEX_DIR = ["row","col","row-reverse","col-reverse"];
const JUSTIFY = ["start","end","center","between","around","evenly"];
const ALIGN = ["start","end","center","baseline","stretch"];
const POSITIONS = ["static","relative","absolute","fixed","sticky"];
const Z_INDEX = ["0","10","20","30","40","50","auto"];
const INSET = ["0","1","2","4","6","8","10","12","16","20","24","auto","full","px"];
const OVERFLOW = ["auto","hidden","visible","scroll","clip"];
const DURATIONS = ["75","100","150","200","300","500","700","1000"];
const EASINGS = ["linear","in","out","in-out"];
const GRADIENT_DIRS = ["to-t","to-tr","to-r","to-br","to-b","to-bl","to-l","to-tl"];
const SCALES = ["0","50","75","90","95","100","105","110","125","150"];
const ROTATES = ["0","1","2","3","6","12","45","90","180"];
const OPACITY_VALS = ["0","5","10","20","25","30","40","50","60","70","75","80","90","95","100"];

type Breakpoint = "" | "sm" | "md" | "lg";
type StateVariant = "" | "hover" | "focus" | "active" | "dark";

const BREAKPOINTS: { id: Breakpoint; icon: React.ReactNode; label: string }[] = [
  { id: "",   icon: <Monitor className="w-3 h-3" />,    label: "Base" },
  { id: "sm", icon: <Smartphone className="w-3 h-3" />, label: "sm (640px)" },
  { id: "md", icon: <Tablet className="w-3 h-3" />,    label: "md (768px)" },
  { id: "lg", icon: <Monitor className="w-3 h-3" />,   label: "lg (1024px)" },
];
const STATE_VARIANTS: { id: StateVariant; label: string }[] = [
  { id: "", label: "Normal" },
  { id: "hover", label: "Hover" },
  { id: "focus", label: "Focus" },
  { id: "active", label: "Active" },
  { id: "dark", label: "Dark" },
];

interface StyleVariant { name: string; classes: string; description: string; }

// ─── Main Component ───────────────────────────────────────────────────────────
export default function DesignInspector({ projectId: _projectId }: { projectId: string }) {
  const { selectedElement, fileContent, selectedFile, applyClassChange } = useEditorStore();
  const { copy, paste, hasCopy } = useStyleClipboard();
  const { toast } = useToast();

  const [breakpoint, setBreakpoint] = useState<Breakpoint>("");
  const [stateVariant, setStateVariant] = useState<StateVariant>("");
  const [activeTab, setActiveTab] = useState<"design" | "themes" | "ai">("design");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [variantsLoading, setVariantsLoading] = useState(false);
  const [variants, setVariants] = useState<StyleVariant[]>([]);

  const prefix = [breakpoint, stateVariant].filter(Boolean).join(":") + (breakpoint || stateVariant ? ":" : "");

  const props = useMemo(
    () => (selectedElement ? classesToStyleProperties(selectedElement.currentClasses) : {}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedElement?.currentClasses]
  );

  const apply = useCallback(
    async (changes: Record<string, string>) => {
      if (!selectedElement || !fileContent) return;
      const filePath = selectedElement.filePath ?? selectedFile ?? "";
      if (!filePath) return;

      const oldClasses = selectedElement.currentClasses;
      let newClasses = applyStylesToClassString(oldClasses, changes);

      if (prefix) {
        const oldSet = new Set(parseClassString(oldClasses));
        const newArr = parseClassString(newClasses).map((cls) => {
          if (!oldSet.has(cls) && !cls.includes(":")) return `${prefix}${cls}`;
          return cls;
        });
        newClasses = newArr.join(" ");
      }

      if (newClasses === oldClasses) return;

      const { findLocationForClasses, replaceClassNameAtLocation } = await import("@/lib/sourceMapper");
      const loc = findLocationForClasses(fileContent, oldClasses, selectedElement.lineNumber);
      const newContent = loc
        ? replaceClassNameAtLocation(fileContent, loc, newClasses)
        : updateClassNameInSource(fileContent, oldClasses, newClasses);

      applyClassChange(filePath, oldClasses, newClasses, newContent);
    },
    [selectedElement, fileContent, selectedFile, applyClassChange, prefix]
  );

  const applyRawClasses = useCallback(
    async (newClasses: string) => {
      if (!selectedElement || !fileContent) return;
      const filePath = selectedElement.filePath ?? selectedFile ?? "";
      if (!filePath) return;
      const old = selectedElement.currentClasses;
      const { findLocationForClasses, replaceClassNameAtLocation } = await import("@/lib/sourceMapper");
      const { updateClassNameInSource: updCls } = await import("@/lib/tailwindParser");
      const loc = findLocationForClasses(fileContent, old, selectedElement.lineNumber);
      const newContent = loc
        ? replaceClassNameAtLocation(fileContent, loc, newClasses)
        : updCls(fileContent, old, newClasses);
      applyClassChange(filePath, old, newClasses, newContent);
    },
    [selectedElement, fileContent, selectedFile, applyClassChange]
  );

  const handleCopy = useCallback(() => {
    if (copy()) toast({ title: "Styles copied!" });
  }, [copy, toast]);

  const handlePaste = useCallback(async () => {
    if (await paste()) toast({ title: "Styles pasted!" });
    else toast({ title: "Nothing to paste", variant: "destructive" });
  }, [paste, toast]);

  const handleAIRebuild = useCallback(async () => {
    if (!aiPrompt.trim() || !selectedElement) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/rebuild", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: aiPrompt,
          currentClasses: selectedElement.currentClasses,
          tagName: selectedElement.tagName,
        }),
      });
      const data = await res.json();
      if (data.classes) {
        await applyRawClasses(data.classes);
        setAiPrompt("");
        toast({ title: "AI rebuilt the element!" });
      }
    } catch {
      toast({ title: "AI rebuild failed", variant: "destructive" });
    } finally {
      setAiLoading(false);
    }
  }, [aiPrompt, selectedElement, applyRawClasses, toast]);

  const handleGenerateVariants = useCallback(async () => {
    if (!selectedElement) return;
    setVariantsLoading(true);
    setVariants([]);
    try {
      const res = await fetch("/api/ai/variants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentClasses: selectedElement.currentClasses,
          tagName: selectedElement.tagName,
        }),
      });
      const data = await res.json();
      if (data.variants) setVariants(data.variants);
    } catch {
      toast({ title: "Failed to generate variants", variant: "destructive" });
    } finally {
      setVariantsLoading(false);
    }
  }, [selectedElement, toast]);

  const applyTheme = useCallback(async (systemId: string) => {
    if (!selectedElement || !fileContent) return;
    const system = DESIGN_SYSTEMS.find((s) => s.id === systemId);
    if (!system) return;
    const tokenKey = detectTokenKey(selectedElement.tagName, selectedElement.currentClasses);
    const newClasses = tokenKey ? system.tokens[tokenKey] : null;
    if (!newClasses) {
      toast({ title: "No matching token for this element type", variant: "destructive" });
      return;
    }
    await applyRawClasses(newClasses);
    toast({ title: `${system.name} theme applied!` });
  }, [selectedElement, fileContent, applyRawClasses, toast]);

  if (!selectedElement) {
    return (
      <div className="flex flex-col h-full bg-[#111] text-white">
        <div className="px-4 py-3 border-b border-white/10">
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-widest">Design</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
          <Wand2 className="w-10 h-10 text-gray-700 mb-4" />
          <p className="text-gray-300 text-sm font-semibold mb-1">Select an element</p>
          <p className="text-gray-600 text-xs leading-relaxed">
            Click any element in the canvas to inspect and edit its design properties
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#111] text-white overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/10 shrink-0">
        <div className="flex items-center justify-between mb-2">
          <code className="text-xs text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded font-mono">
            &lt;{selectedElement.tagName}&gt;
          </code>
          <div className="flex items-center gap-1">
            <button
              onClick={handleCopy}
              title="Copy styles"
              className="flex items-center gap-1 px-2 py-1 text-xs text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded transition-colors"
            >
              <Copy className="w-3 h-3" /> Copy
            </button>
            <button
              onClick={handlePaste}
              disabled={!hasCopy}
              title="Paste styles"
              className="flex items-center gap-1 px-2 py-1 text-xs text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded transition-colors disabled:opacity-40"
            >
              <Clipboard className="w-3 h-3" /> Paste
            </button>
          </div>
        </div>
        <div className="bg-black/30 rounded-lg px-2.5 py-2 font-mono text-xs text-violet-300 break-all leading-relaxed max-h-16 overflow-y-auto">
          {selectedElement.currentClasses || "(no classes)"}
        </div>
      </div>

      {/* Tab switcher */}
      <div className="flex border-b border-white/10 shrink-0">
        {([
          { id: "design", icon: <Paintbrush className="w-3 h-3" />, label: "Design" },
          { id: "themes", icon: <Palette className="w-3 h-3" />,    label: "Themes" },
          { id: "ai",     icon: <Sparkles className="w-3 h-3" />,    label: "AI" },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors",
              activeTab === tab.id
                ? "text-white border-b-2 border-indigo-500"
                : "text-gray-500 hover:text-gray-300"
            )}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto min-h-0">

        {/* ═══ DESIGN TAB ═══ */}
        {activeTab === "design" && (
          <>
            {/* Breakpoint + State selector */}
            <div className="px-4 py-3 border-b border-white/10">
              <p className="text-xs text-gray-500 mb-2 font-medium">Breakpoint</p>
              <div className="flex gap-1 mb-3">
                {BREAKPOINTS.map((bp) => (
                  <button
                    key={bp.id}
                    onClick={() => setBreakpoint(bp.id)}
                    title={bp.label}
                    className={cn(
                      "flex-1 flex items-center justify-center py-1.5 rounded text-xs transition-colors",
                      breakpoint === bp.id
                        ? "bg-indigo-500 text-white"
                        : "bg-white/5 text-gray-400 hover:text-white"
                    )}
                  >
                    {bp.icon}
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-500 mb-2 font-medium">State</p>
              <div className="flex flex-wrap gap-1">
                {STATE_VARIANTS.map((sv) => (
                  <button
                    key={sv.id}
                    onClick={() => setStateVariant(sv.id)}
                    className={cn(
                      "px-2 py-1 rounded text-xs transition-colors",
                      stateVariant === sv.id
                        ? "bg-violet-500 text-white"
                        : "bg-white/5 text-gray-400 hover:text-white"
                    )}
                  >
                    {sv.label}
                  </button>
                ))}
              </div>
              {prefix && (
                <p className="text-xs text-amber-400 mt-2 font-mono">Editing: {prefix}*</p>
              )}
            </div>

            <div className="divide-y divide-white/[0.06]">
              {/* Spacing */}
              <Section icon={<Box className="w-3.5 h-3.5" />} title="Spacing">
                <Row label="Padding X"><Sel value={props.paddingLeft ?? props.padding ?? ""} opts={SPACING} onChange={v => apply({ paddingX: v })} /></Row>
                <Row label="Padding Y"><Sel value={props.paddingTop ?? props.padding ?? ""} opts={SPACING} onChange={v => apply({ paddingY: v })} /></Row>
                <Row label="Margin X"><Sel value={props.marginLeft ?? props.margin ?? ""} opts={SPACING} onChange={v => apply({ marginX: v })} /></Row>
                <Row label="Margin Y"><Sel value={props.marginTop ?? props.margin ?? ""} opts={SPACING} onChange={v => apply({ marginY: v })} /></Row>
                <Row label="Gap"><Sel value={props.gap ?? ""} opts={SPACING} onChange={v => apply({ gap: v })} /></Row>
              </Section>

              {/* Typography */}
              <Section icon={<Type className="w-3.5 h-3.5" />} title="Typography">
                <Row label="Size"><Sel value={props.fontSize ?? ""} opts={FONT_SIZES} onChange={v => apply({ fontSize: v })} /></Row>
                <Row label="Weight"><Sel value={props.fontWeight ?? ""} opts={FONT_WEIGHTS} onChange={v => apply({ fontWeight: v })} /></Row>
                <Row label="Line height"><Sel value={props.lineHeight ?? ""} opts={LINE_HEIGHTS} onChange={v => apply({ lineHeight: v })} /></Row>
                <Row label="Color"><ColorPicker value={props.textColor ?? ""} onChange={v => apply({ textColor: v })} /></Row>
              </Section>

              {/* Layout */}
              <Section icon={<Layout className="w-3.5 h-3.5" />} title="Layout">
                <Row label="Display"><Sel value={props.display ?? ""} opts={DISPLAY} onChange={v => apply({ display: v })} /></Row>
                <Row label="Direction"><Sel value={props.flexDirection ?? ""} opts={FLEX_DIR} onChange={v => apply({ flexDirection: v })} /></Row>
                <Row label="Justify"><Sel value={props.justifyContent ?? ""} opts={JUSTIFY} onChange={v => apply({ justifyContent: v })} /></Row>
                <Row label="Align"><Sel value={props.alignItems ?? ""} opts={ALIGN} onChange={v => apply({ alignItems: v })} /></Row>
                <Row label="Width"><Sel value={props.width ?? ""} opts={[...SPACING,"full","screen","fit","min","max"]} onChange={v => apply({ width: v })} /></Row>
                <Row label="Height"><Sel value={props.height ?? ""} opts={[...SPACING,"full","screen","fit","min","max"]} onChange={v => apply({ height: v })} /></Row>
                <Row label="Overflow X"><Sel value={""} opts={OVERFLOW} onChange={v => apply({ overflowX: v })} /></Row>
                <Row label="Overflow Y"><Sel value={""} opts={OVERFLOW} onChange={v => apply({ overflowY: v })} /></Row>
              </Section>

              {/* Position */}
              <Section icon={<Move className="w-3.5 h-3.5" />} title="Position">
                <Row label="Position"><Sel value={""} opts={POSITIONS} onChange={v => apply({ position: v })} /></Row>
                <Row label="Z-Index"><Sel value={""} opts={Z_INDEX} onChange={v => apply({ zIndex: v })} /></Row>
                <Row label="Top"><Sel value={""} opts={INSET} onChange={v => apply({ top: v })} /></Row>
                <Row label="Right"><Sel value={""} opts={INSET} onChange={v => apply({ right: v })} /></Row>
                <Row label="Bottom"><Sel value={""} opts={INSET} onChange={v => apply({ bottom: v })} /></Row>
                <Row label="Left"><Sel value={""} opts={INSET} onChange={v => apply({ left: v })} /></Row>
              </Section>

              {/* Visual */}
              <Section icon={<Paintbrush className="w-3.5 h-3.5" />} title="Visual">
                <Row label="Background"><ColorPicker value={props.backgroundColor ?? ""} onChange={v => apply({ backgroundColor: v })} /></Row>
                <Row label="Radius"><Sel value={props.borderRadius ?? ""} opts={RADII} onChange={v => apply({ borderRadius: v })} /></Row>
                <Row label="Shadow"><Sel value={props.shadow ?? ""} opts={SHADOWS} onChange={v => apply({ shadow: v })} /></Row>
                <Row label="Border"><Sel value={props.borderWidth ?? ""} opts={["0","1","2","4","8"]} onChange={v => apply({ borderWidth: v })} /></Row>
                <Row label="Border clr"><ColorPicker value={props.borderColor ?? ""} onChange={v => apply({ borderColor: v })} /></Row>
                <Row label="Opacity"><Sel value={props.opacity ?? ""} opts={OPACITY_VALS} onChange={v => apply({ opacity: v })} /></Row>
              </Section>

              {/* Gradient */}
              <Section icon={<Layers className="w-3.5 h-3.5" />} title="Gradient">
                <GradientBuilder onApply={apply} />
              </Section>

              {/* Motion */}
              <Section icon={<Zap className="w-3.5 h-3.5" />} title="Motion">
                <Row label="Transition">
                  <Sel value={""} opts={["all","colors","opacity","shadow","transform","none"]} onChange={v => apply({ transition: v })} />
                </Row>
                <Row label="Duration">
                  <Sel value={""} opts={DURATIONS} onChange={v => apply({ transitionDuration: v })} />
                </Row>
                <Row label="Easing">
                  <Sel value={""} opts={EASINGS} onChange={v => apply({ transitionTimingFunction: v })} />
                </Row>
                <Row label="Scale">
                  <Sel value={""} opts={SCALES} onChange={v => {
                    if (v) apply({ transform: `scale-${v}` });
                  }} />
                </Row>
                <Row label="Rotate">
                  <Sel value={""} opts={ROTATES} onChange={v => {
                    if (v) apply({ transform: `rotate-${v}` });
                  }} />
                </Row>
                <Row label="Animate">
                  <Sel value={""} opts={["none","spin","ping","pulse","bounce","wiggle"]} onChange={v => apply({ animate: v })} />
                </Row>
              </Section>
            </div>
          </>
        )}

        {/* ═══ THEMES TAB ═══ */}
        {activeTab === "themes" && (
          <div className="p-4 space-y-3">
            <p className="text-xs text-gray-500 leading-relaxed">
              Apply a complete design system to this element. Auto-detects the element type
              (button, card, input…) and applies matching tokens.
            </p>
            {DESIGN_SYSTEMS.map((system) => (
              <button
                key={system.id}
                onClick={() => applyTheme(system.id)}
                className="w-full flex items-start gap-3 p-3 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-xl text-left transition-all"
              >
                <div className="w-8 h-8 rounded-lg shrink-0 mt-0.5" style={{ background: system.accent }} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{system.name}</p>
                  <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{system.description}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* ═══ AI TAB ═══ */}
        {activeTab === "ai" && (
          <div className="p-4 space-y-5">
            {/* AI Rebuild */}
            <div>
              <p className="text-xs font-semibold text-gray-300 mb-1">Describe what you want</p>
              <p className="text-xs text-gray-600 leading-relaxed mb-3">
                Describe the element visually and AI will generate perfect Tailwind classes.
              </p>
              <textarea
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder={`e.g. "A premium blue button with rounded corners, subtle shadow, and smooth hover effect"`}
                rows={4}
                className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-gray-600 resize-none outline-none focus:border-indigo-500 transition-colors leading-relaxed"
              />
              <button
                onClick={handleAIRebuild}
                disabled={aiLoading || !aiPrompt.trim()}
                className="w-full mt-2 flex items-center justify-center gap-2 py-2.5 bg-violet-500 hover:bg-violet-600 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-40"
              >
                {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {aiLoading ? "Generating…" : "Rebuild with AI"}
              </button>

              <div className="border-t border-white/10 pt-4 mt-4">
                <p className="text-xs font-semibold text-gray-400 mb-2">Quick prompts</p>
                {[
                  "Modern premium button with gradient and shadow",
                  "Clean card with subtle border and hover elevation",
                  "Full-width hero section with centered content",
                  "Minimal navigation bar with backdrop blur",
                  "Pill badge with soft background color",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => setAiPrompt(prompt)}
                    className="w-full text-left px-3 py-2 text-xs text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors mb-1"
                  >
                    → {prompt}
                  </button>
                ))}
              </div>
            </div>

            {/* AI Variants */}
            <div className="border-t border-white/10 pt-4">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="text-xs font-semibold text-gray-300">Style Variants</p>
                  <p className="text-xs text-gray-600 mt-0.5">Generate 3 distinct style variants in parallel</p>
                </div>
                <button
                  onClick={handleGenerateVariants}
                  disabled={variantsLoading}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-300 text-xs font-medium rounded-lg transition-colors disabled:opacity-40"
                >
                  {variantsLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                  {variantsLoading ? "Generating…" : "Generate"}
                </button>
              </div>

              {variants.length > 0 && (
                <div className="space-y-2 mt-3">
                  {variants.map((v) => (
                    <div key={v.name} className="bg-white/5 border border-white/10 rounded-xl p-3">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-white">{v.name}</span>
                        <button
                          onClick={() => applyRawClasses(v.classes)}
                          className="px-2 py-1 text-[10px] bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 rounded-md transition-colors font-medium"
                        >
                          Apply
                        </button>
                      </div>
                      <p className="text-[10px] text-gray-500 mb-2 leading-relaxed">{v.description}</p>
                      <div className="bg-black/30 rounded-lg px-2 py-1.5 font-mono text-[10px] text-violet-300 break-all leading-relaxed">
                        {v.classes}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Gradient Builder ─────────────────────────────────────────────────────────
function GradientBuilder({ onApply }: { onApply: (changes: Record<string, string>) => void }) {
  const [dir, setDir] = useState("to-r");
  const [from, setFrom] = useState("");
  const [via, setVia] = useState("");
  const [to, setTo] = useState("");

  const apply = () => {
    const classes: string[] = [`bg-gradient-${dir}`];
    if (from) classes.push(`from-${from}`);
    if (via) classes.push(`via-${via}`);
    if (to) classes.push(`to-${to}`);
    onApply({ gradient: classes.join(" ") });
  };

  return (
    <div className="space-y-2">
      <Row label="Direction">
        <Sel value={dir} opts={GRADIENT_DIRS} onChange={setDir} />
      </Row>
      <Row label="From"><ColorPicker value={from} onChange={setFrom} /></Row>
      <Row label="Via"><ColorPicker value={via} onChange={setVia} /></Row>
      <Row label="To"><ColorPicker value={to} onChange={setTo} /></Row>
      {(from || to) && (
        <button
          onClick={apply}
          className="w-full mt-1 py-1.5 text-xs bg-white/10 hover:bg-white/15 text-gray-300 rounded-lg transition-colors font-medium"
        >
          Apply Gradient
        </button>
      )}
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="px-4 py-3">
      <div className="flex items-center gap-2 mb-2.5">
        <span className="text-gray-500">{icon}</span>
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-widest">{title}</span>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-500 w-[72px] shrink-0 truncate">{label}</span>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}

function Sel({ value, opts, onChange }: { value: string; opts: string[]; onChange: (v: string) => void }) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className="w-full bg-white/5 border border-white/10 rounded-md text-xs text-white px-2 py-1.5 outline-none focus:border-indigo-500 transition-colors"
    >
      <option value="">—</option>
      {opts.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

function ColorPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const parts = value.split("-");
  const color = parts[0] ?? "";
  const shade = parts[1] ?? "500";
  return (
    <div className="flex gap-1.5">
      <select
        value={color}
        onChange={e => {
          const c = e.target.value;
          onChange(["white","black","transparent"].includes(c) ? c : c ? `${c}-${shade}` : "");
        }}
        className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-md text-xs text-white px-2 py-1.5 outline-none focus:border-indigo-500"
      >
        <option value="">—</option>
        {COLORS.map(c => <option key={c} value={c}>{c}</option>)}
      </select>
      {color && !["white","black","transparent"].includes(color) && (
        <select
          value={shade}
          onChange={e => onChange(`${color}-${e.target.value}`)}
          className="w-16 bg-white/5 border border-white/10 rounded-md text-xs text-white px-1 py-1.5 outline-none focus:border-indigo-500"
        >
          {SHADES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      )}
    </div>
  );
}
