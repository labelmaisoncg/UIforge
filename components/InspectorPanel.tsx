"use client";

import { useEditorStore } from "@/hooks/useEditorStore";
import { classesToStyleProperties, applyStylesToClassString, updateClassNameInSource } from "@/lib/tailwindParser";
import { useCallback, useMemo } from "react";
import { Paintbrush, Type, Layout, Box, Sliders } from "lucide-react";
import { cn } from "@/lib/utils";

interface InspectorPanelProps {
  projectId: string;
}

// Tailwind scale values
const SPACING_SCALE = ["0", "0.5", "1", "1.5", "2", "2.5", "3", "3.5", "4", "5", "6", "7", "8", "9", "10", "11", "12", "14", "16", "20", "24", "28", "32", "36", "40", "44", "48", "56", "64", "72", "80", "96", "px", "auto"];
const FONT_SIZES = ["xs", "sm", "base", "lg", "xl", "2xl", "3xl", "4xl", "5xl", "6xl", "7xl", "8xl", "9xl"];
const FONT_WEIGHTS = ["thin", "extralight", "light", "normal", "medium", "semibold", "bold", "extrabold", "black"];
const BORDER_RADII = ["none", "sm", "DEFAULT", "md", "lg", "xl", "2xl", "3xl", "full"];
const SHADOWS = ["none", "sm", "DEFAULT", "md", "lg", "xl", "2xl", "inner"];
const COLORS = ["slate", "gray", "zinc", "neutral", "stone", "red", "orange", "amber", "yellow", "lime", "green", "emerald", "teal", "cyan", "sky", "blue", "indigo", "violet", "purple", "fuchsia", "pink", "rose", "white", "black", "transparent"];
const COLOR_SHADES = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"];
const DISPLAY_OPTIONS = ["block", "inline-block", "inline", "flex", "inline-flex", "grid", "hidden"];
const FLEX_DIRECTIONS = ["row", "col", "row-reverse", "col-reverse"];
const JUSTIFY_OPTIONS = ["start", "end", "center", "between", "around", "evenly"];
const ALIGN_OPTIONS = ["start", "end", "center", "baseline", "stretch"];

export default function InspectorPanel({ projectId }: InspectorPanelProps) {
  const { selectedElement, fileContent, selectedFile, applyClassChange } = useEditorStore();

  const currentProps = useMemo(() => {
    if (!selectedElement) return {};
    return classesToStyleProperties(selectedElement.currentClasses);
  }, [selectedElement]);

  const applyChange = useCallback(
    (changes: Record<string, string>) => {
      if (!selectedElement || !fileContent || !selectedFile) return;

      const oldClasses = selectedElement.currentClasses;
      const newClasses = applyStylesToClassString(oldClasses, changes);
      if (newClasses === oldClasses) return; // no-op

      // Try precise location-based replacement first (using line number from source mapper)
      let newContent: string;
      import("@/lib/sourceMapper").then(({ findLocationForClasses, replaceClassNameAtLocation }) => {
        const loc = findLocationForClasses(fileContent, oldClasses, selectedElement.lineNumber);
        if (loc) {
          newContent = replaceClassNameAtLocation(fileContent, loc, newClasses);
        } else {
          // Fallback: regex-based (safe — only touches className strings)
          newContent = updateClassNameInSource(fileContent, oldClasses, newClasses);
        }
        applyClassChange(selectedFile, oldClasses, newClasses, newContent);
      });
    },
    [selectedElement, fileContent, selectedFile, applyClassChange]
  );

  if (!selectedElement) {
    return (
      <div className="flex flex-col h-full bg-[#111] text-white">
        <div className="px-3 py-2 border-b border-white/10">
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Inspector</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
          <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center mb-3">
            <Sliders className="w-6 h-6 text-gray-600" />
          </div>
          <p className="text-gray-400 text-sm font-medium mb-1">Nothing selected</p>
          <p className="text-gray-600 text-xs">
            Click a className in the preview to inspect and edit it
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#111] text-white overflow-y-auto">
      {/* Header */}
      <div className="px-3 py-2 border-b border-white/10 sticky top-0 bg-[#111] z-10">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Inspector</span>
        <div className="mt-1 text-xs text-indigo-300 font-mono truncate">
          {selectedElement.tagName}
        </div>
      </div>

      {/* Current classes */}
      <div className="px-3 py-2 border-b border-white/10">
        <p className="text-xs text-gray-500 mb-1.5">Current classes</p>
        <div className="bg-white/5 rounded-md p-2 font-mono text-xs text-purple-300 break-all leading-relaxed">
          {selectedElement.currentClasses || "(none)"}
        </div>
      </div>

      {/* Sections */}
      <div className="flex-1 divide-y divide-white/10">
        <Section icon={<Box className="w-3.5 h-3.5" />} title="Spacing">
          <PropertyRow label="Padding X">
            <SpacingSelect value={currentProps.paddingLeft ?? currentProps.padding ?? ""} onChange={(v) => applyChange({ paddingX: v })} />
          </PropertyRow>
          <PropertyRow label="Padding Y">
            <SpacingSelect value={currentProps.paddingTop ?? currentProps.padding ?? ""} onChange={(v) => applyChange({ paddingY: v })} />
          </PropertyRow>
          <PropertyRow label="Margin X">
            <SpacingSelect value={currentProps.marginLeft ?? currentProps.margin ?? ""} onChange={(v) => applyChange({ marginX: v })} />
          </PropertyRow>
          <PropertyRow label="Margin Y">
            <SpacingSelect value={currentProps.marginTop ?? currentProps.margin ?? ""} onChange={(v) => applyChange({ marginY: v })} />
          </PropertyRow>
          <PropertyRow label="Gap">
            <SpacingSelect value={currentProps.gap ?? ""} onChange={(v) => applyChange({ gap: v })} />
          </PropertyRow>
        </Section>

        <Section icon={<Type className="w-3.5 h-3.5" />} title="Typography">
          <PropertyRow label="Size">
            <EnumSelect
              value={currentProps.fontSize ?? ""}
              options={FONT_SIZES}
              onChange={(v) => applyChange({ fontSize: v })}
            />
          </PropertyRow>
          <PropertyRow label="Weight">
            <EnumSelect
              value={currentProps.fontWeight ?? ""}
              options={FONT_WEIGHTS}
              onChange={(v) => applyChange({ fontWeight: v })}
            />
          </PropertyRow>
          <PropertyRow label="Color">
            <ColorPicker
              value={currentProps.textColor ?? ""}
              onChange={(v) => applyChange({ textColor: v })}
            />
          </PropertyRow>
        </Section>

        <Section icon={<Layout className="w-3.5 h-3.5" />} title="Layout">
          <PropertyRow label="Display">
            <EnumSelect
              value={currentProps.display ?? ""}
              options={DISPLAY_OPTIONS}
              onChange={(v) => applyChange({ display: v })}
            />
          </PropertyRow>
          <PropertyRow label="Direction">
            <EnumSelect
              value={currentProps.flexDirection ?? ""}
              options={FLEX_DIRECTIONS}
              onChange={(v) => applyChange({ flexDirection: v })}
            />
          </PropertyRow>
          <PropertyRow label="Justify">
            <EnumSelect
              value={currentProps.justifyContent ?? ""}
              options={JUSTIFY_OPTIONS}
              onChange={(v) => applyChange({ justifyContent: v })}
            />
          </PropertyRow>
          <PropertyRow label="Align">
            <EnumSelect
              value={currentProps.alignItems ?? ""}
              options={ALIGN_OPTIONS}
              onChange={(v) => applyChange({ alignItems: v })}
            />
          </PropertyRow>
          <PropertyRow label="Width">
            <SpacingSelect value={currentProps.width ?? ""} onChange={(v) => applyChange({ width: v })} extraOptions={["full", "screen", "auto", "fit", "min", "max"]} />
          </PropertyRow>
          <PropertyRow label="Height">
            <SpacingSelect value={currentProps.height ?? ""} onChange={(v) => applyChange({ height: v })} extraOptions={["full", "screen", "auto", "fit", "min", "max"]} />
          </PropertyRow>
        </Section>

        <Section icon={<Paintbrush className="w-3.5 h-3.5" />} title="Visual">
          <PropertyRow label="Background">
            <ColorPicker
              value={currentProps.backgroundColor ?? ""}
              onChange={(v) => applyChange({ backgroundColor: v })}
            />
          </PropertyRow>
          <PropertyRow label="Radius">
            <EnumSelect
              value={currentProps.borderRadius ?? ""}
              options={BORDER_RADII}
              onChange={(v) => applyChange({ borderRadius: v })}
            />
          </PropertyRow>
          <PropertyRow label="Shadow">
            <EnumSelect
              value={currentProps.shadow ?? ""}
              options={SHADOWS}
              onChange={(v) => applyChange({ shadow: v })}
            />
          </PropertyRow>
          <PropertyRow label="Border">
            <EnumSelect
              value={currentProps.borderWidth ?? ""}
              options={["0", "1", "2", "4", "8"]}
              onChange={(v) => applyChange({ borderWidth: v })}
            />
          </PropertyRow>
          <PropertyRow label="Border color">
            <ColorPicker
              value={currentProps.borderColor ?? ""}
              onChange={(v) => applyChange({ borderColor: v })}
            />
          </PropertyRow>
          <PropertyRow label="Opacity">
            <EnumSelect
              value={currentProps.opacity ?? ""}
              options={["0", "5", "10", "20", "25", "30", "40", "50", "60", "70", "75", "80", "90", "95", "100"]}
              onChange={(v) => applyChange({ opacity: v })}
            />
          </PropertyRow>
        </Section>
      </div>
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="px-3 py-3">
      <div className="flex items-center gap-1.5 mb-3">
        <span className="text-gray-500">{icon}</span>
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{title}</span>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function PropertyRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-500 w-20 shrink-0">{label}</span>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}

function SpacingSelect({
  value,
  onChange,
  extraOptions = [],
}: {
  value: string;
  onChange: (v: string) => void;
  extraOptions?: string[];
}) {
  const opts = [...SPACING_SCALE, ...extraOptions];
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full bg-white/5 border border-white/10 rounded text-xs text-white px-2 py-1 outline-none focus:border-indigo-500"
    >
      <option value="">—</option>
      {opts.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

function EnumSelect({
  value,
  options,
  onChange,
}: {
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full bg-white/5 border border-white/10 rounded text-xs text-white px-2 py-1 outline-none focus:border-indigo-500"
    >
      <option value="">—</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

function ColorPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  // Parse "color-shade" from value
  const parts = value.split("-");
  const [color, setColor] = [parts[0] ?? "", (c: string) => onChange(parts[1] ? `${c}-${parts[1]}` : c)];
  const shade = parts[1] ?? "500";
  const setShade = (s: string) => onChange(color ? `${color}-${s}` : s);

  return (
    <div className="flex gap-1">
      <select
        value={color}
        onChange={(e) => setColor(e.target.value)}
        className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded text-xs text-white px-2 py-1 outline-none focus:border-indigo-500"
      >
        <option value="">—</option>
        {COLORS.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      {color && !["white", "black", "transparent"].includes(color) && (
        <select
          value={shade}
          onChange={(e) => setShade(e.target.value)}
          className="w-16 bg-white/5 border border-white/10 rounded text-xs text-white px-1 py-1 outline-none focus:border-indigo-500"
        >
          {COLOR_SHADES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
