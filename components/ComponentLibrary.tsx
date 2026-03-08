"use client";

import { useDrag } from "react-dnd";
import {
  Square, Box, Type, AlignLeft, MousePointer, Image as ImageIcon, FormInput,
  LayoutGrid, Rows3,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type LibraryComponentType =
  | "section"
  | "container"
  | "heading"
  | "text"
  | "button"
  | "card"
  | "image"
  | "form"
  | "input"
  | "grid"
  | "flex";

export interface LibraryComponentDef {
  type: LibraryComponentType;
  label: string;
  icon: React.ReactNode;
  defaultClasses: string;
  tagName: string;
  placeholder?: string;
}

const COMPONENTS: LibraryComponentDef[] = [
  { type: "section", label: "Section", icon: <Square className="w-4 h-4" />, defaultClasses: "py-16 px-4", tagName: "section" },
  { type: "container", label: "Container", icon: <Box className="w-4 h-4" />, defaultClasses: "max-w-7xl mx-auto px-4", tagName: "div" },
  { type: "heading", label: "Heading", icon: <Type className="w-4 h-4" />, defaultClasses: "text-3xl font-bold text-gray-900", tagName: "h2" },
  { type: "text", label: "Text", icon: <AlignLeft className="w-4 h-4" />, defaultClasses: "text-gray-600 leading-relaxed", tagName: "p" },
  { type: "button", label: "Button", icon: <MousePointer className="w-4 h-4" />, defaultClasses: "px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors", tagName: "button", placeholder: "Button" },
  { type: "card", label: "Card", icon: <Square className="w-4 h-4" />, defaultClasses: "p-6 rounded-xl border border-gray-200 shadow-sm bg-white", tagName: "div" },
  { type: "image", label: "Image", icon: <ImageIcon className="w-4 h-4" />, defaultClasses: "rounded-lg object-cover", tagName: "img" },
  { type: "form", label: "Form", icon: <FormInput className="w-4 h-4" />, defaultClasses: "space-y-4", tagName: "form" },
  { type: "input", label: "Input", icon: <FormInput className="w-4 h-4" />, defaultClasses: "w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500", tagName: "input" },
  { type: "grid", label: "Grid", icon: <LayoutGrid className="w-4 h-4" />, defaultClasses: "grid grid-cols-3 gap-4", tagName: "div" },
  { type: "flex", label: "Flex", icon: <Rows3 className="w-4 h-4" />, defaultClasses: "flex gap-4 items-center", tagName: "div" },
];

const DND_TYPE = "LIBRARY_COMPONENT";

function DraggableComponent({ def }: { def: LibraryComponentDef }) {
  const [{ isDragging }, dragRef] = useDrag({
    type: DND_TYPE,
    item: { component: def },
    collect: (monitor) => ({ isDragging: monitor.isDragging() }),
  });

  return (
    <div
      ref={(el) => { dragRef(el); }}
      className={cn(
        "flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-grab active:cursor-grabbing transition-all",
        "bg-white/5 hover:bg-white/10 border border-transparent hover:border-white/10",
        isDragging && "opacity-50"
      )}
    >
      <span className="text-gray-400 shrink-0">{def.icon}</span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-white truncate">{def.label}</p>
        <p className="text-[10px] text-gray-600 truncate font-mono">{def.tagName}</p>
      </div>
    </div>
  );
}

export default function ComponentLibrary() {
  return (
    <div className="flex flex-col h-full bg-[#111]">
      <div className="px-4 py-3 border-b border-white/10 shrink-0">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-widest">Components</span>
        <p className="text-[11px] text-gray-600 mt-1 leading-relaxed">
          Drag onto the canvas to add
        </p>
      </div>
      <div className="flex-1 overflow-y-auto py-2 px-2 space-y-1">
        {COMPONENTS.map((def) => (
          <DraggableComponent key={def.type} def={def} />
        ))}
      </div>
    </div>
  );
}

export { DND_TYPE, COMPONENTS };
