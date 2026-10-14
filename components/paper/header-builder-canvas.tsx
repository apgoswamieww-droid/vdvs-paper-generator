"use client";

// ============================================================
//  Visual header designer — a free-position canvas over the real
//  paper renderer (WYSIWYG with the PDF engine).
//
//  • Blocks carry percentage geometry (x / y / w of the canvas), so
//    the canvas, the live preview and the exported PDF all lay the
//    header out identically.
//  • Drag a block's ⋮⋮ handle with @dnd-kit; resize with the corner
//    handle; select a block to edit it in the properties panel.
//  • Design mode shows selection chrome; Preview shows the paper as
//    it will print. Existing row-based headers are auto-converted
//    on first open (canvasLayoutFromRows) and saved as canvas.
// ============================================================

import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import {
  DndContext,
  PointerSensor,
  useDraggable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragMoveEvent,
} from "@dnd-kit/core";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { HeaderRenderer, HeaderBlockView } from "./header-renderer";
import {
  CANVAS_LIMITS,
  HEADER_ALIGNS,
  HEADER_COLOR_PRESETS,
  HEADER_LIMITS,
  HEADER_PRESETS,
  HEADER_TOKENS,
  canvasLayoutFromRows,
  clampPercent,
  isCanvasHeader,
  newHeaderBlockId,
  normalizeCanvasLayout,
  type HeaderBlock,
  type HeaderBrandingBlock,
  type HeaderCanvasLayout,
  type HeaderConfig,
  type HeaderIdentityBlock,
  type HeaderMetaGridBlock,
  type HeaderTokenContext,
  type SchoolHeaderProfile,
} from "@/lib/paper-header";
import {
  Eye,
  EyeOff,
  GripVertical,
  ImageIcon,
  LayoutGrid,
  MoveDiagonal,
  PenLine,
  Plus,
  TextIcon,
  Trash2,
} from "lucide-react";

type Props = {
  value: HeaderConfig;
  onChange: (config: HeaderConfig) => void;
  context: HeaderTokenContext;
  logoUrl: string | null;
  schoolDefault: HeaderConfig | null;
  /** School details used to build the layout presets. */
  schoolProfile?: SchoolHeaderProfile | null;
};

const BLOCK_LABEL: Record<HeaderBlock["kind"], string> = {
  branding: "Logo & Branding",
  identity: "Name & Address",
  metaGrid: "Meta box",
  vidyadhishTable: "Strict Table",
};

const ALIGN_SHORT = { left: "L", center: "C", right: "R" } as const;

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function HeaderBuilderCanvas({
  value,
  onChange,
  context,
  logoUrl,
  schoolDefault,
  schoolProfile,
}: Props) {
  // While the parent still holds a row-based config (e.g. an older paper opened
  // for the first time), keep the auto-converted canvas here. The first real
  // edit commits it to the parent as { rows: [], canvas }.
  const [converted, setConverted] = useState<HeaderCanvasLayout | null>(() =>
    isCanvasHeader(value) ? null : canvasLayoutFromRows(value)
  );
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const resizeRef = useRef<{ id: string; startX: number } | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"design" | "preview">("design");

  const isCanvas = isCanvasHeader(value);
  const layout = isCanvas ? normalizeCanvasLayout(value.canvas) : converted ?? canvasLayoutFromRows(value);
  const selected = layout.blocks.find((b) => b.id === selectedId) ?? null;

  function commit(next: HeaderCanvasLayout) {
    setConverted(null);
    onChange({ rows: [], canvas: next });
  }

  function patchLayout(patch: Partial<HeaderCanvasLayout>) {
    commit({ ...layout, ...patch });
  }

  function patchBlock(id: string, patch: Partial<HeaderBlock>) {
    commit({
      ...layout,
      blocks: layout.blocks.map((b) => (b.id === id ? ({ ...b, ...patch } as HeaderBlock) : b)),
    });
  }

  function removeBlock(id: string) {
    commit({ ...layout, blocks: layout.blocks.filter((b) => b.id !== id) });
    if (selectedId === id) setSelectedId(null);
  }

  function addBlock(kind: HeaderBlock["kind"]) {
    if (layout.blocks.length >= CANVAS_LIMITS.maxBlocks) return;
    const base = {
      id: newHeaderBlockId(),
      x: 0,
      y: layout.blocks.length === 0 ? 4 : 8,
      w: kind === "branding" ? 30 : 100,
      align: (kind === "identity" ? "center" : "left") as HeaderBlock["align"],
      visible: true,
    };
    const block: HeaderBlock =
      kind === "branding"
        ? { ...base, kind, logoHeight: 72, showContact: false }
        : kind === "identity"
          ? {
              ...base,
              kind,
              nameText: "{{schoolName}}",
              addressText: "{{schoolAddress}}  •  {{schoolPhone}}",
              fontSize: 18,
              color: "#02015c",
            }
          : kind === "vidyadhishTable"
          ? {
              ...base,
              kind,
              w: 100, // Make it full width by default
              schoolName: "VIDYADHISH VIDYASANKUL",
              examType: "NEET",
              session: "(Academic Session : 2026 - 2027)",
              batch: "RAGHAV",
              testType: "MINOR-6",
              medium: "GUJARATI MEDIUM",
            }
          : {
              ...base,
              kind,
              section: "SHIVAY",
              showSection: true,
              showClass: true,
              showDate: true,
              showDuration: true,
              showTotalMarks: true,
              showSubject: false,
              color: "#02015c",
            };
    commit({ ...layout, blocks: [...layout.blocks, block] });
    setSelectedId(block.id);
  }

  // ── drag & drop (@dnd-kit) ──
  // We ignore dnd-kit's transform and drive position from state via the event
  // delta (in px), converted to canvas percentages. That keeps the dragged
  // block pixel-snapped to the pointer with no ghost/deviation artifacts.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  function moveByDelta(id: string, delta: { x: number; y: number }) {
    const rect = canvasWrapRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    const block = layout.blocks.find((b) => b.id === id);
    if (!block) return;
    patchBlock(id, {
      x: clampPercent(block.x + (delta.x / rect.width) * 100, 0),
      y: clampPercent(block.y + (delta.y / rect.height) * 100, 0),
    });
  }

  function onDragMove(e: DragMoveEvent) {
    if (e.active) moveByDelta(e.active.id as string, e.delta);
  }

  function onDragEnd(e: DragEndEvent) {
    if (e.active) moveByDelta(e.active.id as string, e.delta);
  }

  // ── resize (pointer events — dnd-kit has no resize primitive) ──
  function beginResize(e: ReactPointerEvent<HTMLElement>, id: string) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeRef.current = { id, startX: e.clientX };
  }

  function moveResize(e: ReactPointerEvent<HTMLElement>) {
    const r = resizeRef.current;
    if (!r) return;
    const rect = canvasWrapRef.current?.getBoundingClientRect();
    if (!rect || !rect.width) return;
    const block = layout.blocks.find((b) => b.id === r.id);
    if (!block) return;
    const dw = ((e.clientX - r.startX) / rect.width) * 100;
    patchBlock(r.id, { w: clampPercent(block.w + dw, 30, CANVAS_LIMITS.wMin, CANVAS_LIMITS.wMax) });
    r.startX = e.clientX;
  }

  function endResize(e: ReactPointerEvent<HTMLElement>) {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    resizeRef.current = null;
  }

  const isDefault = schoolDefault
    ? JSON.stringify(layout) ===
      JSON.stringify(
        isCanvasHeader(schoolDefault)
          ? normalizeCanvasLayout(schoolDefault.canvas)
          : canvasLayoutFromRows(schoolDefault)
      )
    : false;

  const presetProfile: SchoolHeaderProfile = schoolProfile ?? {
    name: context.schoolName,
    logoUrl,
    address: null,
    phone: null,
    board: null,
    academicYear: null,
  };

  return (
    <DndContext sensors={sensors} onDragMove={onDragMove} onDragEnd={onDragEnd}>
      <div className="flex flex-col xl:flex-row gap-6 items-start">
        
        {/* ── Left Column: Canvas ── */}
        <div className="flex-1 w-full flex flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-sm">
          {/* ── toolbar ── */}
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <PenLine className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-semibold">Live Canvas</span>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
              {(["design", "preview"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors",
                    mode === m ? "bg-background text-foreground shadow" : "text-muted-foreground hover:text-foreground hover:bg-muted/80"
                  )}
                >
                  {m === "design" ? <PenLine className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* ── canvas ── */}
          <div
            ref={canvasWrapRef}
            className={cn(
              "overflow-x-auto px-6 py-8 flex items-start justify-center",
              mode === "design" ? "bg-muted/20" : "bg-muted/40"
            )}
            onClick={() => setSelectedId(null)}
          >
            <div
              className={cn(
                "relative w-full max-w-[650px] touch-none rounded-sm shadow-[0_0_0_1px_#3f3f46,0_12px_40px_rgba(0,0,0,0.4)] transition-all",
                mode === "design" ? "bg-white" : "bg-white"
              )}
              style={{ 
                height: mode === "design" ? layout.height + 60 : layout.height,
                backgroundImage: mode === "design" ? "radial-gradient(#d4d4d8 1px, transparent 1px)" : "none",
                backgroundSize: "20px 20px",
                backgroundPosition: "0 0"
              }}
            >
              {mode === "design" ? (
                layout.blocks
                  .filter((b) => b.visible)
                  .map((block) => (
                    <DesignBlock
                      key={block.id}
                      block={block}
                      selected={block.id === selectedId}
                      context={context}
                      logoUrl={logoUrl}
                      onSelect={(id) => setSelectedId(id)}
                      onRemove={removeBlock}
                      onBeginResize={beginResize}
                      onMoveResize={moveResize}
                      onEndResize={endResize}
                    />
                  ))
              ) : (
                <HeaderRenderer config={{ rows: [], canvas: layout }} context={context} logoUrl={logoUrl} />
              )}

              {mode === "design" && layout.blocks.filter((b) => b.visible).length === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground opacity-60">
                  <LayoutGrid className="h-10 w-10 mb-3 text-muted-foreground" />
                  <p className="text-sm font-medium">Click "Add Element" on the right to start building.</p>
                </div>
              )}
              
              {/* Height Adjuster */}
              {mode === "design" && (
                <div className="absolute -bottom-10 left-0 right-0 flex items-center justify-center gap-3 opacity-60 hover:opacity-100 transition-opacity">
                   <span className="text-xs text-muted-foreground font-medium whitespace-nowrap">Canvas Height: {layout.height}px</span>
                   <input 
                     type="range" 
                     min={CANVAS_LIMITS.heightMin} 
                     max={CANVAS_LIMITS.heightMax} 
                     value={layout.height} 
                     onChange={(e) => patchLayout({ height: Number(e.target.value) })}
                     className="w-48 accent-primary cursor-ew-resize"
                   />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Right Column: Tools & Properties ── */}
        <div className="w-full xl:w-80 flex flex-col gap-4 shrink-0">
          
          {/* Add Blocks */}
          <div className="rounded-xl border border-border bg-card p-5 text-card-foreground shadow-sm space-y-4">
            <h3 className="text-sm font-semibold text-foreground">Add Element</h3>
            <div className="grid grid-cols-2 gap-2">
              <AddBlockButton
                icon={<ImageIcon className="h-4 w-4" />}
                label="Logo"
                disabled={layout.blocks.length >= CANVAS_LIMITS.maxBlocks}
                onClick={() => addBlock("branding")}
              />
              <AddBlockButton
                icon={<TextIcon className="h-4 w-4" />}
                label="Name"
                disabled={layout.blocks.length >= CANVAS_LIMITS.maxBlocks}
                onClick={() => addBlock("identity")}
              />
              <AddBlockButton
                icon={<LayoutGrid className="h-4 w-4" />}
                label="Meta Info"
                disabled={layout.blocks.length >= CANVAS_LIMITS.maxBlocks}
                onClick={() => addBlock("metaGrid")}
              />
              <AddBlockButton
                icon={<LayoutGrid className="h-4 w-4" />}
                label="Strict Table"
                disabled={layout.blocks.length >= CANVAS_LIMITS.maxBlocks}
                onClick={() => addBlock("vidyadhishTable")}
              />
            </div>
          </div>

          {/* Properties Editor */}
          <div className="rounded-xl border border-border bg-card p-5 text-card-foreground shadow-sm min-h-[300px] flex flex-col">
            <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
              <PenLine className="h-4 w-4" /> Properties
            </h3>
            
            {selected ? (
              <BlockProperties
                block={selected}
                logoUrl={logoUrl}
                onPatch={patchBlock}
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center text-muted-foreground space-y-2">
                 <MoveDiagonal className="h-8 w-8 opacity-40" />
                 <p className="text-sm">Select an element on the canvas<br/>to edit its properties here.</p>
              </div>
            )}
          </div>

          {/* Presets & Reset */}
          <div className="rounded-xl border border-border bg-card p-5 text-card-foreground shadow-sm space-y-4">
            <h3 className="text-sm font-semibold text-foreground">Quick Layouts</h3>
            <div className="grid grid-cols-1 gap-2">
              {HEADER_PRESETS.map((preset) => (
                <Button
                  key={preset.id}
                  type="button"
                  variant="outline"
                  size="sm"
                  title={preset.description}
                  className="justify-start border-border text-foreground hover:bg-muted"
                  onClick={() => {
                    if(window.confirm('Apply this layout? Current design will be overwritten.')) {
                      commit(canvasLayoutFromRows(preset.build({ ...presetProfile, logoUrl })))
                    }
                  }}
                >
                  <LayoutGrid className="h-4 w-4 mr-2 text-muted-foreground" />
                  {preset.label}
                </Button>
              ))}
            </div>
            {schoolDefault && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full mt-2 text-muted-foreground hover:text-foreground hover:bg-muted"
                disabled={isDefault}
                onClick={() => {
                  if(window.confirm('Reset to default? Current design will be overwritten.')) {
                    commit(
                      isCanvasHeader(schoolDefault)
                        ? normalizeCanvasLayout(schoolDefault.canvas)
                        : canvasLayoutFromRows(schoolDefault)
                    )
                  }
                }}
              >
                Reset to default
              </Button>
            )}
          </div>

        </div>
      </div>
    </DndContext>
  );
}

// ============================================================
//  Design block — real renderer + selection chrome + handles
// ============================================================

function DesignBlock({
  block,
  selected,
  context,
  logoUrl,
  onSelect,
  onRemove,
  onBeginResize,
  onMoveResize,
  onEndResize,
}: {
  block: HeaderBlock;
  selected: boolean;
  context: HeaderTokenContext;
  logoUrl: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onBeginResize: (e: ReactPointerEvent<HTMLElement>, id: string) => void;
  onMoveResize: (e: ReactPointerEvent<HTMLElement>) => void;
  onEndResize: (e: ReactPointerEvent<HTMLElement>) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: block.id });

  return (
      <div
        ref={setNodeRef}
        className={cn(
          "group absolute z-10 box-border transition-opacity cursor-grab active:cursor-grabbing",
          isDragging && "opacity-60",
          selected && "outline outline-2 outline-offset-1 outline-primary shadow-lg",
          !selected && "outline-dashed outline-1 outline-offset-1 outline-primary/40 hover:outline-primary/60"
        )}
        style={{
          left: `${block.x}%`,
          top: `${block.y}%`,
          width: `${block.w}%`,
          pointerEvents: "auto",
        }}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(block.id);
        }}
        {...attributes}
        {...listeners}
      >
      <HeaderBlockView block={block} context={context} logoUrl={logoUrl} />

      {/* Label + drag + delete */}
      <div
        className={cn(
          "absolute -top-2.5 flex items-center gap-0.5 rounded bg-card border border-border px-1 py-0.5 text-[10px] text-foreground shadow-sm transition",
          selected ? "opacity-100" : "-top-2.5 opacity-0 group-hover:opacity-100"
        )}
      >
        <span className="px-1 font-medium">{BLOCK_LABEL[block.kind]}</span>
        <button
          type="button"
          title="Delete block"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onRemove(block.id);
          }}
          className="ml-1 p-0.5 text-muted-foreground hover:text-destructive rounded hover:bg-muted transition-colors"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Resize handle */}
      {selected && (
        <div
          className="absolute -bottom-2 -right-2 flex h-5 w-5 cursor-se-resize items-center justify-center rounded-full border border-zinc-500 bg-zinc-800 text-white shadow-md hover:bg-zinc-700 transition-colors"
          style={{ touchAction: "none" }}
          onPointerDown={(e) => {
            e.stopPropagation();
            onBeginResize(e, block.id);
          }}
          onPointerMove={onMoveResize}
          onPointerUp={onEndResize}
          onPointerCancel={onEndResize}
        >
          <MoveDiagonal className="h-3 w-3" />
        </div>
      )}
    </div>
  );
}

function AddBlockButton({
  icon,
  label,
  disabled,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled}
      onClick={onClick}
      className="gap-1.5 border-border text-foreground hover:bg-muted disabled:opacity-40"
    >
      {icon}
      {label}
    </Button>
  );
}

// ============================================================
//  Properties panel
// ============================================================

function BlockProperties({
  block,
  logoUrl,
  onPatch,
}: {
  block: HeaderBlock;
  logoUrl: string | null;
  onPatch: (id: string, patch: Partial<HeaderBlock>) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">{BLOCK_LABEL[block.kind]}</span>
        <div className="flex items-center gap-1">
          {HEADER_ALIGNS.map((a) => (
            <Button
              key={a.value}
              type="button"
              variant={block.align === a.value ? "default" : "outline"}
              size="icon-xs"
              onClick={() => onPatch(block.id, { align: a.value })}
              className="h-7 w-7 text-xs"
              title={a.label}
            >
              {ALIGN_SHORT[a.value]}
            </Button>
          ))}
        </div>
      </div>

      {block.kind === "branding" && (
        <BrandingFields
          block={block}
          logoUrl={logoUrl}
          onPatch={(patch) => onPatch(block.id, patch)}
        />
      )}

      {block.kind === "identity" && (
        <IdentityFields block={block} onPatch={(patch) => onPatch(block.id, patch)} />
      )}

      {block.kind === "metaGrid" && (
        <MetaFields block={block} onPatch={(patch) => onPatch(block.id, patch)} />
      )}
      
      {block.kind === "vidyadhishTable" && (
        <VidyadhishTableFields block={block} onPatch={(patch) => onPatch(block.id, patch)} />
      )}

      {/* Note: We removed the X/Y/W manual coordinate inputs from properties.
          Users will solely use the visual canvas handles to move and resize, 
          which is a vastly simpler and more intuitive UX. */}
    </div>
  );
}

function BrandingFields({
  block,
  logoUrl,
  onPatch,
}: {
  block: HeaderBrandingBlock;
  logoUrl: string | null;
  onPatch: (patch: Partial<HeaderBrandingBlock>) => void;
}) {
  return (
    <div className="space-y-2.5">
      {!logoUrl && (
        <p className="text-[10px] text-amber-400">No school logo yet — upload one in School Settings.</p>
      )}
      <div className="flex items-center justify-between gap-2">
        <Label className="text-[11px] text-muted-foreground">Logo height (px)</Label>
        <Input
          type="number"
          min={HEADER_LIMITS.logoHeightMin}
          max={HEADER_LIMITS.logoHeightMax}
          value={block.logoHeight}
          onChange={(e) =>
            onPatch({ logoHeight: clamp(Number(e.target.value), HEADER_LIMITS.logoHeightMin, HEADER_LIMITS.logoHeightMax) })
          }
          className="h-7 w-20 text-xs"
        />
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        Contact line under logo
        <Switch checked={block.showContact} onCheckedChange={(v) => onPatch({ showContact: v })} />
      </div>
    </div>
  );
}

function IdentityFields({
  block,
  onPatch,
}: {
  block: HeaderIdentityBlock;
  onPatch: (patch: Partial<HeaderIdentityBlock>) => void;
}) {
  return (
    <div className="space-y-2.5">
      <div className="space-y-1">
        <Label className="text-[11px] text-muted-foreground">School name</Label>
        <Textarea
          value={block.nameText}
          onChange={(e) => onPatch({ nameText: e.target.value.slice(0, 300) })}
          placeholder="e.g., {{schoolName}}"
          rows={2}
          className="min-h-0 resize-none border-input bg-background text-xs text-foreground"
        />
        <TokenRow onInsert={(token) => onPatch({ nameText: block.nameText ? `${block.nameText} ${token}` : token })} />
      </div>

      <div className="space-y-1">
        <Label className="text-[11px] text-muted-foreground">Address / contact line</Label>
        <Textarea
          value={block.addressText}
          onChange={(e) => onPatch({ addressText: e.target.value.slice(0, 500) })}
          placeholder="e.g., {{schoolAddress}}  •  {{schoolPhone}}"
          rows={2}
          className="min-h-0 resize-none border-input bg-background text-xs text-foreground"
        />
        <TokenRow onInsert={(token) => onPatch({ addressText: block.addressText ? `${block.addressText} ${token}` : token })} />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-[10px] text-muted-foreground">Name size (pt)</Label>
          <Input
            type="number"
            min={HEADER_LIMITS.fontSizeMin}
            max={HEADER_LIMITS.fontSizeMax}
            value={block.fontSize}
            onChange={(e) =>
              onPatch({ fontSize: clamp(Number(e.target.value), HEADER_LIMITS.fontSizeMin, HEADER_LIMITS.fontSizeMax) })
            }
            className="h-7 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[10px] text-muted-foreground">Name color</Label>
          <div className="flex items-center gap-1.5">
            <Select value={block.color} onValueChange={(v) => v && onPatch({ color: v })}>
              <SelectTrigger className="h-7 w-full text-xs" size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HEADER_COLOR_PRESETS.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="inline-block h-3 w-3 rounded-full border border-border"
                        style={{ backgroundColor: c.value }}
                      />
                      {c.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <input
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(block.color) ? block.color : "#1a1a1a"}
              onChange={(e) => onPatch({ color: e.target.value })}
              className="h-7 w-8 cursor-pointer rounded-md border border-border bg-transparent p-0.5"
              aria-label="Custom name color"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function MetaFields({
  block,
  onPatch,
}: {
  block: HeaderMetaGridBlock;
  onPatch: (patch: Partial<HeaderMetaGridBlock>) => void;
}) {
  return (
    <div className="space-y-2.5">
      <div className="space-y-1">
        <Label className="text-[11px] text-muted-foreground">Section</Label>
        <Input
          value={block.section}
          onChange={(e) => onPatch({ section: e.target.value.slice(0, 80) })}
          placeholder="e.g., SHIVAY"
          className="h-8 border-input bg-background text-xs text-foreground"
        />
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
        {(
          [
            ["showSection", "Section"],
            ["showClass", "Class / Standard"],
            ["showDate", "Exam Date"],
            ["showDuration", "Time / Duration"],
            ["showTotalMarks", "Max. Marks"],
            ["showSubject", "Subject"],
          ] as const
        ).map(([key, label]) => (
          <div key={key} className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            {label}
            <Switch checked={block[key]} onCheckedChange={(v) => onPatch({ [key]: v })} />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        Field color
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(block.color) ? block.color : "#02015c"}
          onChange={(e) => onPatch({ color: e.target.value })}
          className="h-7 w-8 cursor-pointer rounded-md border border-border bg-transparent p-0.5"
          aria-label="Meta bar color"
        />
      </div>
    </div>
  );
}

function VidyadhishTableFields({
  block,
  onPatch,
}: {
  block: Extract<HeaderBlock, { kind: "vidyadhishTable" }>;
  onPatch: (patch: Partial<Extract<HeaderBlock, { kind: "vidyadhishTable" }>>) => void;
}) {
  return (
    <div className="space-y-2.5">
      <div className="space-y-1">
        <Label className="text-[11px] text-muted-foreground">School Name</Label>
        <Input
          value={block.schoolName}
          onChange={(e) => onPatch({ schoolName: e.target.value })}
          className="h-8 border-input bg-background text-xs text-foreground"
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">Exam Type (Top Right)</Label>
          <Input
            value={block.examType}
            onChange={(e) => onPatch({ examType: e.target.value })}
            className="h-8 border-input bg-background text-xs text-foreground"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">Session Text</Label>
          <Input
            value={block.session}
            onChange={(e) => onPatch({ session: e.target.value })}
            className="h-8 border-input bg-background text-xs text-foreground"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">Batch Name</Label>
          <Input
            value={block.batch}
            onChange={(e) => onPatch({ batch: e.target.value })}
            className="h-8 border-input bg-background text-xs text-foreground"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">Test Type</Label>
          <Input
            value={block.testType}
            onChange={(e) => onPatch({ testType: e.target.value })}
            className="h-8 border-input bg-background text-xs text-foreground"
          />
        </div>
      </div>
      <div className="space-y-1">
        <Label className="text-[11px] text-muted-foreground">Bottom Text (Medium)</Label>
        <Input
          value={block.medium}
          onChange={(e) => onPatch({ medium: e.target.value })}
          className="h-8 border-input bg-background text-xs text-foreground"
        />
      </div>
    </div>
  );
}

function TokenRow({ onInsert }: { onInsert: (token: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {HEADER_TOKENS.map((t) => (
        <button
          key={t.token}
          type="button"
          title={`${t.label} — e.g. ${t.sample}`}
          onClick={() => onInsert(t.token)}
          className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground hover:bg-muted/80 hover:text-foreground transition-colors"
        >
          {t.token}
        </button>
      ))}
    </div>
  );
}