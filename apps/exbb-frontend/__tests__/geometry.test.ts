import type { ShapeData } from "@repo/validation/shape";
import { describe, expect, it } from "vitest";
import {
  boundsContain,
  hitTest,
  normalizeRect,
  shapeBounds,
} from "@/draw/geometry";

const style = { stroke: "#6366f1", strokeWidth: 2 };

const rect: ShapeData = {
  type: "rect",
  x: 100,
  y: 100,
  w: 200,
  h: 100,
  ...style,
};

const ellipse: ShapeData = {
  type: "ellipse",
  cx: 200,
  cy: 150,
  rx: 100,
  ry: 50,
  ...style,
};

const line: ShapeData = {
  type: "line",
  x1: 100,
  y1: 100,
  x2: 300,
  y2: 100,
  ...style,
};

const freehand: ShapeData = {
  type: "freehand",
  points: [
    [100, 100],
    [150, 120],
    [200, 100],
  ],
  ...style,
};

describe("normalizeRect", () => {
  it("turns a backwards drag into a positive rectangle", () => {
    expect(normalizeRect(300, 250, 100, 100)).toEqual({
      x: 100,
      y: 100,
      w: 200,
      h: 150,
    });
  });
});

describe("shapeBounds", () => {
  it("returns a bounding box for every shape type", () => {
    expect(shapeBounds(rect)).toEqual({ x: 100, y: 100, w: 200, h: 100 });
    expect(shapeBounds(ellipse)).toEqual({ x: 100, y: 100, w: 200, h: 100 });
    expect(shapeBounds(line)).toEqual({ x: 100, y: 100, w: 200, h: 0 });
    expect(shapeBounds(freehand)).toEqual({ x: 100, y: 100, w: 100, h: 20 });
  });

  it("prefilters points outside the bounds plus tolerance", () => {
    const bounds = shapeBounds(rect);
    expect(boundsContain(bounds, { x: 200, y: 150 })).toBe(true);
    expect(boundsContain(bounds, { x: 500, y: 150 })).toBe(false);
    expect(boundsContain(bounds, { x: 500, y: 150 }, 300)).toBe(true);
  });
});

describe("hitTest", () => {
  it("hits a rectangle edge and corner but not its interior", () => {
    expect(hitTest(rect, { x: 200, y: 100 }, 4)).toBe(true);
    expect(hitTest(rect, { x: 100, y: 100 }, 4)).toBe(true);
    expect(hitTest(rect, { x: 200, y: 150 }, 4)).toBe(false);
  });

  it("hits an ellipse outline and misses its centre", () => {
    expect(hitTest(ellipse, { x: 300, y: 150 }, 4)).toBe(true);
    expect(hitTest(ellipse, { x: 200, y: 100 }, 4)).toBe(true);
    expect(hitTest(ellipse, { x: 200, y: 150 }, 4)).toBe(false);
  });

  it("hits a line near the segment and misses far away", () => {
    expect(hitTest(line, { x: 200, y: 102 }, 4)).toBe(true);
    expect(hitTest(line, { x: 200, y: 140 }, 4)).toBe(false);
  });

  it("hits a freehand path near its segments", () => {
    expect(hitTest(freehand, { x: 125, y: 112 }, 4)).toBe(true);
    expect(hitTest(freehand, { x: 125, y: 150 }, 4)).toBe(false);
  });
});
