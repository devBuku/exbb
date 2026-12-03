import { z } from "zod";

const MAX_COORD = 1e6;
const coordSchema = z.number().finite().min(-MAX_COORD).max(MAX_COORD);
const sizeSchema = z.number().finite().min(0).max(MAX_COORD);
const strokeSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Stroke must be a #rrggbb hex colour");
const strokeWidthSchema = z.number().finite().min(1).max(20);

export const rectShapeDataSchema = z.object({
  type: z.literal("rect"),
  x: coordSchema,
  y: coordSchema,
  w: sizeSchema,
  h: sizeSchema,
  stroke: strokeSchema,
  strokeWidth: strokeWidthSchema,
});

export const ellipseShapeDataSchema = z.object({
  type: z.literal("ellipse"),
  cx: coordSchema,
  cy: coordSchema,
  rx: sizeSchema,
  ry: sizeSchema,
  stroke: strokeSchema,
  strokeWidth: strokeWidthSchema,
});

export const lineShapeDataSchema = z.object({
  type: z.enum(["line", "arrow"]),
  x1: coordSchema,
  y1: coordSchema,
  x2: coordSchema,
  y2: coordSchema,
  stroke: strokeSchema,
  strokeWidth: strokeWidthSchema,
});

export const freehandShapeDataSchema = z.object({
  type: z.literal("freehand"),
  points: z
    .array(z.tuple([coordSchema, coordSchema]))
    .min(1)
    .max(5000),
  stroke: strokeSchema,
  strokeWidth: strokeWidthSchema,
});

export const shapeDataSchema = z.discriminatedUnion("type", [
  rectShapeDataSchema,
  ellipseShapeDataSchema,
  lineShapeDataSchema,
  freehandShapeDataSchema,
]);

export type ShapeData = z.infer<typeof shapeDataSchema>;

export interface ShapeRecord {
  id: string;
  seq: number;
  type: "RECT" | "ELLIPSE" | "LINE" | "ARROW" | "FREEHAND";
  data: ShapeData;
  authorId: string;
  createdAt: string;
}

export function toPrismaShapeType(
  type: ShapeData["type"],
): ShapeRecord["type"] {
  switch (type) {
    case "rect":
      return "RECT";
    case "ellipse":
      return "ELLIPSE";
    case "line":
      return "LINE";
    case "arrow":
      return "ARROW";
    case "freehand":
      return "FREEHAND";
  }
}
