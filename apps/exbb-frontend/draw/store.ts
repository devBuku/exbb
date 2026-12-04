import type { ShapeData } from "@repo/validation/shape";

export interface CanvasShape {
  id: string;
  data: ShapeData;
}

/** Shapes are keyed by id and kept in insertion order, which is the draw order. */
export function createShapeStore() {
  const shapes = new Map<string, CanvasShape>();
  const order: string[] = [];

  function add(shape: CanvasShape): void {
    if (!shapes.has(shape.id)) {
      order.push(shape.id);
    }
    shapes.set(shape.id, shape);
  }

  function remove(ids: string[]): void {
    for (const id of ids) {
      if (!shapes.delete(id)) continue;
      const index = order.indexOf(id);
      if (index !== -1) order.splice(index, 1);
    }
  }

  function replace(nextShapes: CanvasShape[]): void {
    shapes.clear();
    order.length = 0;
    for (const shape of nextShapes) {
      add(shape);
    }
  }

  function list(): CanvasShape[] {
    const result: CanvasShape[] = [];
    for (const id of order) {
      const shape = shapes.get(id);
      if (shape) result.push(shape);
    }
    return result;
  }

  function get(id: string): CanvasShape | undefined {
    return shapes.get(id);
  }

  return { add, get, remove, replace, list };
}
