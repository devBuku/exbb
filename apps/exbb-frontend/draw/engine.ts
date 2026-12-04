import type { ShapeData } from "@repo/validation/shape";
import type { ClientMessage, ServerMessage } from "@repo/validation/ws";
import { hitTest, shapeBounds, type Bounds, type Point } from "./geometry";
import { drawShape } from "./shapes";
import { createShapeStore, type CanvasShape } from "./store";

export type DrawTool = "rect" | "ellipse" | "arrow" | "freehand";
export type Tool = "move" | DrawTool | "eraser";

export interface HistoryState {
  canUndo: boolean;
  canRedo: boolean;
}

export interface Viewport {
  x: number;
  y: number;
  scale: number;
}

export interface CanvasEngineOptions {
  container: HTMLElement;
  roomSlug: string;
  send: (message: ClientMessage) => void;
  stroke?: string;
  strokeWidth?: number;
  onHistoryChange?: (state: HistoryState) => void;
}

export interface CanvasEngine {
  applyMessage: (message: ServerMessage) => void;
  destroy: () => void;
  exportPng: () => void;
  redo: () => void;
  setStroke: (stroke: string) => void;
  setStrokeWidth: (width: number) => void;
  setTool: (tool: Tool) => void;
  undo: () => void;
}

const CANVAS_CLASS = "absolute inset-0 h-full w-full";
const CLICK_THRESHOLD_PX = 3;
const ERASER_RADIUS = 10;
const GRID_SIZE = 22;
const MIN_SCALE = 0.2;
const MAX_SCALE = 5;
const MAX_HISTORY = 100;
const MAX_FREEHAND_POINTS = 5000;

interface Draft {
  pointerId: number;
  tool: DrawTool;
  start: Point;
  current: Point;
  points: Point[];
}

interface Pan {
  pointerId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
}

type HistoryEntry =
  | { kind: "add"; shape: CanvasShape }
  | { kind: "erase"; shapes: CanvasShape[] };

function isDrawTool(tool: Tool): tool is DrawTool {
  return tool !== "move" && tool !== "eraser";
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  ) {
    return true;
  }
  return target.closest("button, a, summary") !== null;
}

function draftShape(
  draft: Draft,
  stroke: string,
  strokeWidth: number,
): ShapeData | null {
  const { start, current } = draft;
  const dx = current.x - start.x;
  const dy = current.y - start.y;

  if (draft.tool === "freehand") {
    if (draft.points.length < 2) return null;
    return {
      type: "freehand",
      points: draft.points.map(({ x, y }): [number, number] => [x, y]),
      stroke,
      strokeWidth,
    };
  }

  if (Math.hypot(dx, dy) < CLICK_THRESHOLD_PX) return null;

  if (draft.tool === "rect") {
    return {
      type: "rect",
      x: Math.min(start.x, current.x),
      y: Math.min(start.y, current.y),
      w: Math.abs(dx),
      h: Math.abs(dy),
      stroke,
      strokeWidth,
    };
  }

  if (draft.tool === "ellipse") {
    return {
      type: "ellipse",
      cx: (start.x + current.x) / 2,
      cy: (start.y + current.y) / 2,
      rx: Math.abs(dx) / 2,
      ry: Math.abs(dy) / 2,
      stroke,
      strokeWidth,
    };
  }

  return {
    type: draft.tool,
    x1: start.x,
    y1: start.y,
    x2: current.x,
    y2: current.y,
    stroke,
    strokeWidth,
  };
}

function unionBounds(boundsList: Bounds[]): Bounds {
  const left = Math.min(...boundsList.map((bounds) => bounds.x));
  const top = Math.min(...boundsList.map((bounds) => bounds.y));
  const right = Math.max(...boundsList.map((bounds) => bounds.x + bounds.w));
  const bottom = Math.max(...boundsList.map((bounds) => bounds.y + bounds.h));
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** A framework-free drawing surface that keeps shapes out of React state. */
export function createCanvasEngine({
  container,
  roomSlug,
  send,
  stroke = "#6366f1",
  strokeWidth = 3,
  onHistoryChange,
}: CanvasEngineOptions): CanvasEngine {
  const store = createShapeStore();
  const controller = new AbortController();
  const { signal } = controller;
  const viewport: Viewport = { x: 0, y: 0, scale: 1 };
  const undoStack: HistoryEntry[] = [];
  const redoStack: HistoryEntry[] = [];
  const pendingErase = new Set<string>();

  const staticCanvas = document.createElement("canvas");
  const interactiveCanvas = document.createElement("canvas");
  for (const canvas of [staticCanvas, interactiveCanvas]) {
    canvas.className = CANVAS_CLASS;
    canvas.setAttribute("aria-hidden", "true");
    container.append(canvas);
  }
  interactiveCanvas.style.touchAction = "none";

  const staticContext = staticCanvas.getContext("2d");
  const interactiveContext = interactiveCanvas.getContext("2d");

  let tool: Tool = "move";
  let currentStroke = stroke;
  let currentStrokeWidth = strokeWidth;
  let draft: Draft | null = null;
  let pan: Pan | null = null;
  let erasing: { pointerId: number } | null = null;
  let eraserPoint: Point | null = null;
  let lastErase: CanvasShape[] | null = null;
  let spaceHeld = false;
  let frameId: number | null = null;
  let pixelRatio = 1;

  function notifyHistory(): void {
    onHistoryChange?.({
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
    });
  }

  function record(entry: HistoryEntry): void {
    undoStack.push(entry);
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack.length = 0;
    notifyHistory();
  }

  function applyTransform(ctx: CanvasRenderingContext2D): void {
    ctx.setTransform(
      pixelRatio * viewport.scale,
      0,
      0,
      pixelRatio * viewport.scale,
      pixelRatio * viewport.x,
      pixelRatio * viewport.y,
    );
  }

  function clearLayer(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
  ): void {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    applyTransform(ctx);
  }

  function redrawStatic(): void {
    if (!staticContext) return;
    clearLayer(staticContext, staticCanvas);
    for (const shape of store.list()) {
      if (!pendingErase.has(shape.id)) drawShape(staticContext, shape.data);
    }
  }

  function drawEraserCursor(ctx: CanvasRenderingContext2D): void {
    if (!eraserPoint) return;
    ctx.beginPath();
    ctx.arc(eraserPoint.x, eraserPoint.y, ERASER_RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = "#a1a1aa";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawInteractive(): void {
    if (!interactiveContext) return;
    clearLayer(interactiveContext, interactiveCanvas);

    for (const id of pendingErase) {
      const shape = store.get(id);
      if (shape) drawShape(interactiveContext, shape.data, 0.3);
    }

    if (draft) {
      const preview = draftShape(draft, currentStroke, currentStrokeWidth);
      if (preview) drawShape(interactiveContext, preview, 0.8);
    }

    if (tool === "eraser") drawEraserCursor(interactiveContext);
  }

  function scheduleFrame(): void {
    if (frameId !== null) return;
    frameId = requestAnimationFrame(() => {
      frameId = null;
      drawInteractive();
    });
  }

  function updateBackground(): void {
    container.style.backgroundPosition = `${viewport.x}px ${viewport.y}px`;
    container.style.backgroundSize = `${GRID_SIZE * viewport.scale}px ${GRID_SIZE * viewport.scale}px`;
  }

  function updateCursor(): void {
    if (pan) {
      interactiveCanvas.style.cursor = "grabbing";
    } else if (tool === "eraser") {
      interactiveCanvas.style.cursor = "none";
    } else if (tool === "move" || spaceHeld) {
      interactiveCanvas.style.cursor = "grab";
    } else {
      interactiveCanvas.style.cursor = "crosshair";
    }
  }

  function resize(): void {
    const bounds = container.getBoundingClientRect();
    pixelRatio = window.devicePixelRatio || 1;

    for (const canvas of [staticCanvas, interactiveCanvas]) {
      canvas.width = Math.max(1, Math.round(bounds.width * pixelRatio));
      canvas.height = Math.max(1, Math.round(bounds.height * pixelRatio));
    }

    redrawStatic();
    drawInteractive();
    updateBackground();
  }

  function pointFromEvent(event: PointerEvent): Point {
    const bounds = interactiveCanvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left - viewport.x) / viewport.scale,
      y: (event.clientY - bounds.top - viewport.y) / viewport.scale,
    };
  }

  function releasePointer(pointerId: number): void {
    if (interactiveCanvas.hasPointerCapture(pointerId)) {
      interactiveCanvas.releasePointerCapture(pointerId);
    }
  }

  function addLocalShape(shape: CanvasShape): void {
    store.add(shape);
    record({ kind: "add", shape });
    send({
      type: "shape:add",
      roomId: roomSlug,
      shape: { id: shape.id, data: shape.data },
    });
    redrawStatic();
  }

  function startDraft(event: PointerEvent, drawTool: DrawTool): void {
    interactiveCanvas.setPointerCapture(event.pointerId);
    const point = pointFromEvent(event);
    draft = {
      pointerId: event.pointerId,
      tool: drawTool,
      start: point,
      current: point,
      points: [point],
    };
    scheduleFrame();
  }

  function commitDraft(event: PointerEvent): void {
    if (!draft || draft.pointerId !== event.pointerId) return;

    const finished = draft;
    draft = null;
    releasePointer(event.pointerId);
    const data = draftShape(finished, currentStroke, currentStrokeWidth);
    if (data) {
      addLocalShape({ id: crypto.randomUUID(), data });
    }
    drawInteractive();
  }

  function addEraseHits(point: Point): void {
    let changed = false;
    for (const shape of store.list()) {
      if (pendingErase.has(shape.id)) continue;
      if (hitTest(shape.data, point, ERASER_RADIUS)) {
        pendingErase.add(shape.id);
        changed = true;
      }
    }
    if (changed) redrawStatic();
    drawInteractive();
  }

  function commitErase(event: PointerEvent): void {
    if (!erasing || erasing.pointerId !== event.pointerId) return;

    erasing = null;
    releasePointer(event.pointerId);

    const shapes: CanvasShape[] = [];
    for (const id of pendingErase) {
      const shape = store.get(id);
      if (shape) shapes.push(shape);
    }
    pendingErase.clear();

    if (shapes.length > 0) {
      const ids = shapes.map((shape) => shape.id);
      lastErase = shapes;
      store.remove(ids);
      record({ kind: "erase", shapes });
      send({ type: "shape:erase", roomId: roomSlug, ids });
    }

    redrawStatic();
    drawInteractive();
  }

  interactiveCanvas.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0) return;
      event.preventDefault();

      if (tool === "move" || spaceHeld) {
        interactiveCanvas.setPointerCapture(event.pointerId);
        pan = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          originX: viewport.x,
          originY: viewport.y,
        };
        updateCursor();
        return;
      }

      if (tool === "eraser") {
        erasing = { pointerId: event.pointerId };
        interactiveCanvas.setPointerCapture(event.pointerId);
        addEraseHits(pointFromEvent(event));
        return;
      }

      startDraft(event, tool);
    },
    { signal },
  );

  interactiveCanvas.addEventListener(
    "pointermove",
    (event) => {
      if (pan && pan.pointerId === event.pointerId) {
        viewport.x = pan.originX + (event.clientX - pan.startX);
        viewport.y = pan.originY + (event.clientY - pan.startY);
        redrawStatic();
        drawInteractive();
        updateBackground();
        return;
      }

      if (erasing && erasing.pointerId === event.pointerId) {
        eraserPoint = pointFromEvent(event);
        addEraseHits(eraserPoint);
        return;
      }

      if (draft && draft.pointerId === event.pointerId) {
        const point = pointFromEvent(event);
        draft.current = point;
        if (draft.tool === "freehand") {
          const last = draft.points.at(-1)!;
          if (
            draft.points.length < MAX_FREEHAND_POINTS &&
            Math.hypot(point.x - last.x, point.y - last.y) >= 2
          ) {
            draft.points.push(point);
          }
        }
        scheduleFrame();
        return;
      }

      if (tool === "eraser") {
        eraserPoint = pointFromEvent(event);
        scheduleFrame();
      }
    },
    { signal },
  );

  interactiveCanvas.addEventListener(
    "pointerup",
    (event) => {
      if (pan && pan.pointerId === event.pointerId) {
        pan = null;
        releasePointer(event.pointerId);
        updateCursor();
        return;
      }
      if (erasing) {
        commitErase(event);
        return;
      }
      commitDraft(event);
    },
    { signal },
  );

  interactiveCanvas.addEventListener(
    "pointercancel",
    (event) => {
      if (pan) {
        pan = null;
        releasePointer(event.pointerId);
        updateCursor();
        return;
      }
      if (erasing) {
        erasing = null;
        pendingErase.clear();
        releasePointer(event.pointerId);
        redrawStatic();
        drawInteractive();
        return;
      }
      draft = null;
      releasePointer(event.pointerId);
      drawInteractive();
    },
    { signal },
  );

  interactiveCanvas.addEventListener(
    "pointerleave",
    () => {
      if (tool !== "eraser") return;
      eraserPoint = null;
      scheduleFrame();
    },
    { signal },
  );

  interactiveCanvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      const bounds = interactiveCanvas.getBoundingClientRect();
      const pointer = {
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
      };

      if (event.ctrlKey || event.metaKey) {
        const world = {
          x: (pointer.x - viewport.x) / viewport.scale,
          y: (pointer.y - viewport.y) / viewport.scale,
        };
        const nextScale = Math.min(
          MAX_SCALE,
          Math.max(
            MIN_SCALE,
            viewport.scale * Math.exp(-event.deltaY * 0.0015),
          ),
        );
        viewport.scale = nextScale;
        viewport.x = pointer.x - world.x * nextScale;
        viewport.y = pointer.y - world.y * nextScale;
      } else {
        viewport.x -= event.deltaX;
        viewport.y -= event.deltaY;
      }

      redrawStatic();
      drawInteractive();
      updateBackground();
    },
    { signal, passive: false },
  );

  window.addEventListener(
    "keydown",
    (event) => {
      if (event.code !== "Space" || isEditableTarget(event.target)) return;
      spaceHeld = true;
      updateCursor();
      event.preventDefault();
    },
    { signal },
  );

  window.addEventListener(
    "keyup",
    (event) => {
      if (event.code !== "Space") return;
      spaceHeld = false;
      updateCursor();
    },
    { signal },
  );

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  function applyMessage(message: ServerMessage): void {
    if (message.type === "joined") {
      store.replace(message.shapes.map(({ id, data }) => ({ id, data })));
      redrawStatic();
      return;
    }
    if (message.type === "shape:added") {
      store.add({ id: message.shape.id, data: message.shape.data });
      redrawStatic();
      return;
    }
    if (message.type === "shape:erased") {
      store.remove(message.ids);
      lastErase = null;
      redrawStatic();
      return;
    }
    if (message.type === "error" && lastErase) {
      for (const shape of lastErase) store.add(shape);
      lastErase = null;
      redrawStatic();
    }
  }

  function setTool(nextTool: Tool): void {
    tool = nextTool;
    draft = null;
    pendingErase.clear();
    redrawStatic();
    drawInteractive();
    updateCursor();
  }

  function setStroke(nextStroke: string): void {
    currentStroke = nextStroke;
  }

  function setStrokeWidth(nextWidth: number): void {
    currentStrokeWidth = nextWidth;
  }

  function undo(): void {
    const entry = undoStack.pop();
    if (!entry) return;

    if (entry.kind === "add") {
      store.remove([entry.shape.id]);
      send({
        type: "shape:erase",
        roomId: roomSlug,
        ids: [entry.shape.id],
      });
    } else {
      for (const shape of entry.shapes) {
        store.add(shape);
        send({
          type: "shape:add",
          roomId: roomSlug,
          shape: { id: shape.id, data: shape.data },
        });
      }
    }

    redoStack.push(entry);
    redrawStatic();
    notifyHistory();
  }

  function redo(): void {
    const entry = redoStack.pop();
    if (!entry) return;

    if (entry.kind === "add") {
      store.add(entry.shape);
      send({
        type: "shape:add",
        roomId: roomSlug,
        shape: { id: entry.shape.id, data: entry.shape.data },
      });
    } else {
      const ids = entry.shapes.map((shape) => shape.id);
      store.remove(ids);
      send({ type: "shape:erase", roomId: roomSlug, ids });
    }

    undoStack.push(entry);
    redrawStatic();
    notifyHistory();
  }

  function exportPng(): void {
    const shapes = store.list();
    if (shapes.length === 0) return;

    const bounds = unionBounds(shapes.map((shape) => shapeBounds(shape.data)));
    const padding = 40;
    const contentWidth = bounds.w + padding * 2;
    const contentHeight = bounds.h + padding * 2;
    const exportScale = Math.min(
      1,
      4000 / Math.max(contentWidth, contentHeight),
    );

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(contentWidth * exportScale));
    canvas.height = Math.max(1, Math.round(contentHeight * exportScale));
    const context = canvas.getContext("2d");
    if (!context) return;

    const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    context.fillStyle = dark ? "#101013" : "#fbfaf8";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.scale(exportScale, exportScale);
    context.translate(padding - bounds.x, padding - bounds.y);
    for (const shape of shapes) drawShape(context, shape.data);

    const link = document.createElement("a");
    link.download = `exbb-${roomSlug}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  function destroy(): void {
    controller.abort();
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
    resizeObserver.disconnect();
    staticCanvas.remove();
    interactiveCanvas.remove();
  }

  updateCursor();
  updateBackground();

  return {
    applyMessage,
    destroy,
    exportPng,
    redo,
    setStroke,
    setStrokeWidth,
    setTool,
    undo,
  };
}
