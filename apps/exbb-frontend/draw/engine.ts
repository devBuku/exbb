import type { ShapeData } from "@repo/validation/shape";
import type { ClientMessage, ServerMessage } from "@repo/validation/ws";
import { drawShape } from "./shapes";
import { createShapeStore, type CanvasShape } from "./store";

export type Tool = "rect";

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
}

export interface CanvasEngine {
  applyMessage: (message: ServerMessage) => void;
  destroy: () => void;
  setStroke: (stroke: string) => void;
  setTool: (tool: Tool) => void;
}

const CANVAS_CLASS = "absolute inset-0 h-full w-full";
const CLICK_THRESHOLD_PX = 3;

function toCanvasShape(shape: { id: string; data: ShapeData }): CanvasShape {
  return { id: shape.id, data: shape.data };
}

function rectFromPoints(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  stroke: string,
  strokeWidth: number,
): ShapeData {
  return {
    type: "rect",
    x: Math.min(startX, endX),
    y: Math.min(startY, endY),
    w: Math.abs(endX - startX),
    h: Math.abs(endY - startY),
    stroke,
    strokeWidth,
  };
}

interface Draft {
  pointerId: number;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

/** A framework-free drawing surface that keeps shapes out of React state. */
export function createCanvasEngine({
  container,
  roomSlug,
  send,
  stroke = "#6366f1",
  strokeWidth = 3,
}: CanvasEngineOptions): CanvasEngine {
  const store = createShapeStore();
  const controller = new AbortController();
  const { signal } = controller;
  const viewport: Viewport = { x: 0, y: 0, scale: 1 };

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

  let tool: Tool = "rect";
  let currentStroke = stroke;
  let currentStrokeWidth = strokeWidth;
  let draft: Draft | null = null;
  let frameId: number | null = null;
  let width = 1;
  let height = 1;
  let pixelRatio = 1;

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
      drawShape(staticContext, shape.data);
    }
  }

  function drawDraft(): void {
    if (!interactiveContext) return;
    clearLayer(interactiveContext, interactiveCanvas);
    if (!draft) return;

    const preview = rectFromPoints(
      draft.startX,
      draft.startY,
      draft.currentX,
      draft.currentY,
      currentStroke,
      currentStrokeWidth,
    );
    drawShape(interactiveContext, preview, 0.8);
  }

  function scheduleDraftFrame(): void {
    if (frameId !== null) return;
    frameId = requestAnimationFrame(() => {
      frameId = null;
      drawDraft();
    });
  }

  function resize(): void {
    const bounds = container.getBoundingClientRect();
    width = Math.max(1, Math.round(bounds.width));
    height = Math.max(1, Math.round(bounds.height));
    pixelRatio = window.devicePixelRatio || 1;

    for (const canvas of [staticCanvas, interactiveCanvas]) {
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
    }
    redrawStatic();
    drawDraft();
  }

  function pointFromEvent(event: PointerEvent): { x: number; y: number } {
    const bounds = interactiveCanvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left - viewport.x) / viewport.scale,
      y: (event.clientY - bounds.top - viewport.y) / viewport.scale,
    };
  }

  function finishDraft(event: PointerEvent): void {
    if (!draft || event.pointerId !== draft.pointerId) return;

    const { startX, startY, currentX, currentY } = draft;
    draft = null;

    if (interactiveCanvas.hasPointerCapture(event.pointerId)) {
      interactiveCanvas.releasePointerCapture(event.pointerId);
    }

    drawDraft();
    const moved = Math.hypot(currentX - startX, currentY - startY);
    if (moved < CLICK_THRESHOLD_PX) return;

    const shape: CanvasShape = {
      id: crypto.randomUUID(),
      data: rectFromPoints(
        startX,
        startY,
        currentX,
        currentY,
        currentStroke,
        currentStrokeWidth,
      ),
    };
    store.add(shape);
    redrawStatic();
    send({
      type: "shape:add",
      roomId: roomSlug,
      shape: { id: shape.id, data: shape.data },
    });
  }

  interactiveCanvas.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0 || tool !== "rect") return;
      event.preventDefault();
      interactiveCanvas.setPointerCapture(event.pointerId);
      const point = pointFromEvent(event);
      draft = {
        pointerId: event.pointerId,
        startX: point.x,
        startY: point.y,
        currentX: point.x,
        currentY: point.y,
      };
      scheduleDraftFrame();
    },
    { signal },
  );

  interactiveCanvas.addEventListener(
    "pointermove",
    (event) => {
      if (!draft || event.pointerId !== draft.pointerId) return;
      const point = pointFromEvent(event);
      draft.currentX = point.x;
      draft.currentY = point.y;
      scheduleDraftFrame();
    },
    { signal },
  );

  interactiveCanvas.addEventListener("pointerup", finishDraft, { signal });
  interactiveCanvas.addEventListener("pointercancel", finishDraft, {
    signal,
  });

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  function applyMessage(message: ServerMessage): void {
    if (message.type === "joined") {
      store.replace(message.shapes.map(toCanvasShape));
      redrawStatic();
      return;
    }
    if (message.type === "shape:added") {
      store.add(toCanvasShape(message.shape));
      redrawStatic();
      return;
    }
    if (message.type === "shape:erased") {
      store.remove(message.ids);
      redrawStatic();
    }
  }

  function setTool(nextTool: Tool): void {
    tool = nextTool;
    interactiveCanvas.style.cursor = tool === "rect" ? "crosshair" : "default";
  }

  function setStroke(nextStroke: string): void {
    currentStroke = nextStroke;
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

  setTool(tool);

  return { applyMessage, destroy, setStroke, setTool };
}
