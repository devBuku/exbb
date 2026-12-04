import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCanvasEngine } from "@/draw/engine";

function fakeContext(): CanvasRenderingContext2D {
  return {
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    rect: vi.fn(),
    ellipse: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
}

const disconnect = vi.fn();

class FakeResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = disconnect;
}

const sampleRect = {
  type: "rect" as const,
  x: 10,
  y: 20,
  w: 100,
  h: 50,
  stroke: "#6366f1",
  strokeWidth: 3,
};

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    FakeResizeObserver as unknown as typeof ResizeObserver,
  );
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn(() => 1),
  );
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    fakeContext(),
  );
  Object.defineProperty(HTMLElement.prototype, "setPointerCapture", {
    configurable: true,
    value: vi.fn(),
  });
  Object.defineProperty(HTMLElement.prototype, "releasePointerCapture", {
    configurable: true,
    value: vi.fn(),
  });
  Object.defineProperty(HTMLElement.prototype, "hasPointerCapture", {
    configurable: true,
    value: vi.fn(() => false),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

function setup() {
  const container = document.createElement("div");
  document.body.append(container);
  const send = vi.fn();
  const engine = createCanvasEngine({
    container,
    roomSlug: "general",
    send,
  });
  return { container, engine, send };
}

describe("createCanvasEngine", () => {
  it("releases listeners, the observer and its canvases on destroy", () => {
    const abort = vi.spyOn(AbortController.prototype, "abort");
    const { container, engine } = setup();
    expect(container.querySelectorAll("canvas")).toHaveLength(2);

    engine.destroy();

    expect(abort).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(container.querySelectorAll("canvas")).toHaveLength(0);
  });

  it("cancels a pending animation frame on destroy", () => {
    const { container, engine } = setup();
    const interactive = container.querySelectorAll("canvas")[1]!;

    interactive.dispatchEvent(
      new MouseEvent("pointerdown", { clientX: 10, clientY: 10, button: 0 }),
    );

    engine.destroy();

    expect(requestAnimationFrame).toHaveBeenCalled();
    expect(cancelAnimationFrame).toHaveBeenCalledWith(1);
  });

  it("sends one shape:add when a drag ends", () => {
    vi.stubGlobal("crypto", { randomUUID: () => "shape-1" });
    const { container, engine, send } = setup();
    const interactive = container.querySelectorAll("canvas")[1]!;

    interactive.dispatchEvent(
      new MouseEvent("pointerdown", { clientX: 10, clientY: 20, button: 0 }),
    );
    interactive.dispatchEvent(
      new MouseEvent("pointermove", { clientX: 60, clientY: 90 }),
    );
    interactive.dispatchEvent(
      new MouseEvent("pointerup", { clientX: 60, clientY: 90 }),
    );

    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({
      type: "shape:add",
      roomId: "general",
      shape: {
        id: "shape-1",
        data: {
          type: "rect",
          x: 10,
          y: 20,
          w: 50,
          h: 70,
          stroke: "#6366f1",
          strokeWidth: 3,
        },
      },
    });

    engine.destroy();
  });
});
