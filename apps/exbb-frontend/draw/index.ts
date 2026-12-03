import { HTTP_BACKEND_URL } from "@/app/config";
import axios from "axios";

type Shape =
  | {
      type: "rect";
      x: number;
      y: number;
      width: number;
      height: number;
    }
  | {
      type: "circle";
      center_x: number;
      center_y: number;
      radius: number;
    };

export async function initDraw(
  canvas: HTMLCanvasElement,
  roomSlug: string,
  socket: WebSocket,
) {
  const ctx = canvas.getContext("2d");

  let existingShapes: Shape[] = await getExistingShapesFromServer(roomSlug);

  if (!ctx) return;

  socket.onmessage = (event) => {
    let message;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }

    if (message.type !== "chat") return;

    try {
      const parsedShape = JSON.parse(message.message);
      if (parsedShape?.type === "rect") {
        existingShapes.push(parsedShape);
        clearCanvas(ctx, canvas, existingShapes);
      }
    } catch {
      // Ignore messages that are not drawing shapes.
    }
  };

  clearCanvas(ctx, canvas, existingShapes);

  let clicked = false;
  let startX = 0;
  let startY = 0;

  canvas.addEventListener("mousedown", (e) => {
    const rect = canvas.getBoundingClientRect();
    clicked = true;
    startX = e.clientX - rect.left;
    startY = e.clientY - rect.top;
  });

  canvas.addEventListener("mouseup", (e) => {
    const rect = canvas.getBoundingClientRect();
    clicked = false;
    const width = e.clientX - rect.left - startX;
    const height = e.clientY - rect.top - startY;
    const shape: Shape = {
      type: "rect",
      x: startX,
      y: startY,
      width: width,
      height: height,
    };
    existingShapes.push(shape);
    socket.send(
      JSON.stringify({
        type: "chat",
        roomId: roomSlug,
        message: JSON.stringify(shape),
      }),
    );
  });

  canvas.addEventListener("mousemove", (e) => {
    if (clicked) {
      const rect = canvas.getBoundingClientRect();
      const width = e.clientX - rect.left - startX;
      const height = e.clientY - rect.top - startY;

      clearCanvas(ctx, canvas, existingShapes);

      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.strokeRect(startX, startY, width, height);
    }
  });
}

function clearCanvas(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  existingShapes: Shape[],
) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(0, 0, 0)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  existingShapes.map((shape) => {
    if (shape.type === "rect") {
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.strokeRect(shape.x, shape.y, shape.width, shape.height);
    }
  });
}

async function getExistingShapesFromServer(roomSlug: string) {
  try {
    const response = await axios.get(
      `${HTTP_BACKEND_URL}/api/chat/${roomSlug}`,
      {
        withCredentials: true,
      },
    );
    const messages = response.data.chats ?? [];
    const shapes: Shape[] = [];

    messages.forEach((x: { message: string }) => {
      try {
        const messageData = JSON.parse(x.message);
        if (messageData?.type === "rect") {
          shapes.push(messageData);
        }
      } catch {
        // Ignore messages that are not drawing shapes.
      }
    });

    return shapes;
  } catch {
    return [];
  }
}
