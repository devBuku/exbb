import type { ShapeData } from "@repo/validation/shape";

export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

const ELLIPSE_SAMPLES = 64;

export function normalizeRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): Bounds {
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    w: Math.abs(x2 - x1),
    h: Math.abs(y2 - y1),
  };
}

export function shapeBounds(shape: ShapeData): Bounds {
  switch (shape.type) {
    case "rect":
      return { x: shape.x, y: shape.y, w: shape.w, h: shape.h };
    case "ellipse":
      return {
        x: shape.cx - shape.rx,
        y: shape.cy - shape.ry,
        w: shape.rx * 2,
        h: shape.ry * 2,
      };
    case "line":
    case "arrow":
      return normalizeRect(shape.x1, shape.y1, shape.x2, shape.y2);
    case "freehand": {
      const xs = shape.points.map(([x]) => x);
      const ys = shape.points.map(([, y]) => y);
      return {
        x: Math.min(...xs),
        y: Math.min(...ys),
        w: Math.max(...xs) - Math.min(...xs),
        h: Math.max(...ys) - Math.min(...ys),
      };
    }
  }
}

export function boundsContain(
  bounds: Bounds,
  point: Point,
  margin = 0,
): boolean {
  return (
    point.x >= bounds.x - margin &&
    point.x <= bounds.x + bounds.w + margin &&
    point.y >= bounds.y - margin &&
    point.y <= bounds.y + bounds.h + margin
  );
}

function distanceToSegment(point: Point, start: Point, end: Point): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) {
    return Math.hypot(point.x - start.x, point.y - start.y);
  }

  const t = Math.max(
    0,
    Math.min(
      1,
      ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared,
    ),
  );
  return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));
}

function ellipsePoints(
  shape: Extract<ShapeData, { type: "ellipse" }>,
): Point[] {
  const points: Point[] = [];
  for (let index = 0; index < ELLIPSE_SAMPLES; index++) {
    const angle = (index / ELLIPSE_SAMPLES) * Math.PI * 2;
    points.push({
      x: shape.cx + shape.rx * Math.cos(angle),
      y: shape.cy + shape.ry * Math.sin(angle),
    });
  }
  return points;
}

function distanceToPath(point: Point, path: Point[]): number {
  let shortest = Number.POSITIVE_INFINITY;
  for (let index = 1; index < path.length; index++) {
    shortest = Math.min(
      shortest,
      distanceToSegment(point, path[index - 1]!, path[index]!),
    );
  }
  return shortest;
}

function distanceToRectOutline(
  point: Point,
  shape: Extract<ShapeData, { type: "rect" }>,
): number {
  const corners: Point[] = [
    { x: shape.x, y: shape.y },
    { x: shape.x + shape.w, y: shape.y },
    { x: shape.x + shape.w, y: shape.y + shape.h },
    { x: shape.x, y: shape.y + shape.h },
    { x: shape.x, y: shape.y },
  ];
  return distanceToPath(point, corners);
}

/** True when the point is within `radius` of the shape's stroke. */
export function hitTest(
  shape: ShapeData,
  point: Point,
  radius: number,
): boolean {
  const tolerance = radius + shape.strokeWidth / 2;
  if (!boundsContain(shapeBounds(shape), point, tolerance)) return false;

  switch (shape.type) {
    case "rect":
      return distanceToRectOutline(point, shape) <= tolerance;
    case "ellipse":
      return distanceToPath(point, ellipsePoints(shape)) <= tolerance;
    case "line":
    case "arrow":
      return (
        distanceToSegment(
          point,
          { x: shape.x1, y: shape.y1 },
          { x: shape.x2, y: shape.y2 },
        ) <= tolerance
      );
    case "freehand": {
      if (shape.points.length === 1) {
        const [x, y] = shape.points[0]!;
        return Math.hypot(point.x - x, point.y - y) <= tolerance;
      }
      const path = shape.points.map(([x, y]) => ({ x, y }));
      return distanceToPath(point, path) <= tolerance;
    }
  }
}
