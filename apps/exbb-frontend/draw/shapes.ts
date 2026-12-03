import type { ShapeData } from "@repo/validation/shape";

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  width: number,
): void {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  const headLength = Math.max(8, width * 3);

  ctx.moveTo(toX, toY);
  ctx.lineTo(
    toX - headLength * Math.cos(angle - Math.PI / 7),
    toY - headLength * Math.sin(angle - Math.PI / 7),
  );
  ctx.moveTo(toX, toY);
  ctx.lineTo(
    toX - headLength * Math.cos(angle + Math.PI / 7),
    toY - headLength * Math.sin(angle + Math.PI / 7),
  );
}

export function drawShape(
  ctx: CanvasRenderingContext2D,
  data: ShapeData,
  opacity = 1,
): void {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = data.stroke;
  ctx.lineWidth = data.strokeWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  switch (data.type) {
    case "rect":
      ctx.rect(data.x, data.y, data.w, data.h);
      break;
    case "ellipse":
      ctx.ellipse(data.cx, data.cy, data.rx, data.ry, 0, 0, Math.PI * 2);
      break;
    case "line":
    case "arrow":
      ctx.moveTo(data.x1, data.y1);
      ctx.lineTo(data.x2, data.y2);
      if (data.type === "arrow") {
        drawArrowHead(
          ctx,
          data.x1,
          data.y1,
          data.x2,
          data.y2,
          data.strokeWidth,
        );
      }
      break;
    case "freehand":
      data.points.forEach(([x, y], index) => {
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      break;
  }
  ctx.stroke();
  ctx.restore();
}
