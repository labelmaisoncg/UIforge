"use client";

import { useDrop } from "react-dnd";
import { DetectedElement } from "@/lib/elementDetector";
import { ChevronRight, GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { DND_TYPE } from "./ComponentLibrary";

interface ElementTreeProps {
  elements: DetectedElement[];
  selectedUid: string | null;
  onElementSelect: (el: DetectedElement) => void;
  onDropComponent?: (targetUid: string | null, component: { type: string; defaultClasses: string; tagName: string; placeholder?: string }) => void;
}

function ElementRow({
  el,
  isSelected,
  onSelect,
  depth = 0,
}: {
  el: DetectedElement;
  isSelected: boolean;
  onSelect: () => void;
  depth?: number;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition-colors group",
        isSelected ? "bg-indigo-500/20 border border-indigo-500/30" : "hover:bg-white/5 border border-transparent",
        "text-sm"
      )}
      style={{ paddingLeft: `${8 + depth * 12}px` }}
    >
      <GripVertical className="w-3 h-3 text-gray-600 opacity-0 group-hover:opacity-100 shrink-0" />
      <span className="text-base leading-none shrink-0">{el.icon}</span>
      <span className="flex-1 min-w-0 truncate text-gray-300">{el.label}</span>
      <code className="text-[10px] text-gray-600 truncate max-w-[80px] shrink-0">
        &lt;{el.tagName}&gt;
      </code>
    </button>
  );
}

export default function ElementTree({
  elements,
  selectedUid,
  onElementSelect,
  onDropComponent,
}: ElementTreeProps) {
  const [{ isOver, canDrop }, dropRef] = useDrop({
    accept: DND_TYPE,
    drop: (item: { component: { type: string; defaultClasses: string; tagName: string; placeholder?: string } }) => {
      onDropComponent?.(selectedUid, item.component);
    },
    collect: (monitor) => ({
      isOver: monitor.isOver(),
      canDrop: monitor.canDrop(),
    }),
  });

  if (elements.length === 0) {
    return (
      <div className="flex flex-col h-full bg-[#111]">
        <div className="px-4 py-3 border-b border-white/10 shrink-0">
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-widest">Element Tree</span>
        </div>
        <div
          ref={(el) => { dropRef(el); }}
          className={cn(
            "flex-1 flex flex-col items-center justify-center p-4 text-center border-2 border-dashed rounded-lg m-2 transition-colors",
            isOver && canDrop ? "border-indigo-500 bg-indigo-500/10" : "border-white/10"
          )}
        >
          <p className="text-gray-500 text-xs font-medium">Select a page to see structure</p>
          <p className="text-gray-600 text-[11px] mt-1">Or drag a component here to add</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#111]" ref={(el) => { dropRef(el); }}>
      <div className="px-4 py-3 border-b border-white/10 shrink-0">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-widest">Element Tree</span>
        <p className="text-[11px] text-gray-600 mt-1">Click to select, drag to reorder</p>
      </div>
      <div
        className={cn(
          "flex-1 overflow-y-auto py-2 px-2 space-y-0.5 min-h-[120px] transition-colors",
          isOver && canDrop && "bg-indigo-500/5 rounded-lg"
        )}
      >
        <div className="flex items-center gap-2 px-2 py-1.5 mb-1">
          <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
          <span className="text-xs font-medium text-gray-400">Page</span>
        </div>
        {elements.map((el) => (
          <ElementRow
            key={el.uid}
            el={el}
            isSelected={selectedUid === el.uid}
            onSelect={() => onElementSelect(el)}
          />
        ))}
      </div>
    </div>
  );
}
