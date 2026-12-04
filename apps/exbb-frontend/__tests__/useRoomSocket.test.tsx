import { act, renderHook } from "@testing-library/react";
import { StrictMode, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRoomSocket } from "@/hooks/useRoomSocket";

class FakeWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static instances: FakeWebSocket[] = [];

  readyState = FakeWebSocket.CONNECTING;
  sent: string[] = [];
  private listeners = new Map<string, Array<(event: unknown) => void>>();

  constructor(public readonly url: string) {
    FakeWebSocket.instances.push(this);
  }

  addEventListener(type: string, listener: (event: unknown) => void): void {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(listener);
    this.listeners.set(type, listeners);
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(): void {
    if (this.readyState === FakeWebSocket.CLOSED) return;
    this.readyState = FakeWebSocket.CLOSED;
    this.emit("close", { code: 1000 });
  }

  open(): void {
    this.readyState = FakeWebSocket.OPEN;
    this.emit("open", {});
  }

  serverClose(code: number): void {
    this.readyState = FakeWebSocket.CLOSED;
    this.emit("close", { code });
  }

  receive(payload: unknown): void {
    this.emit("message", { data: JSON.stringify(payload) });
  }

  private emit(type: string, event: unknown): void {
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }
}

function sentMessages(socket: FakeWebSocket): unknown[] {
  return socket.sent.map((value) => JSON.parse(value));
}

beforeEach(() => {
  FakeWebSocket.instances = [];
  vi.stubGlobal("WebSocket", FakeWebSocket);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useRoomSocket", () => {
  it("sends join_room when the socket opens", () => {
    const { result } = renderHook(() => useRoomSocket("general"));
    const socket = FakeWebSocket.instances[0]!;

    act(() => socket.open());

    expect(result.current.status).toBe("open");
    expect(sentMessages(socket)).toEqual([
      { type: "join_room", roomId: "general" },
    ]);
  });

  it("reconnects with backoff after an abnormal close", () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0);
    const { result } = renderHook(() => useRoomSocket("general"));

    act(() => FakeWebSocket.instances[0]!.open());
    act(() => FakeWebSocket.instances[0]!.serverClose(1006));

    expect(result.current.status).toBe("reconnecting");
    expect(FakeWebSocket.instances).toHaveLength(1);

    act(() => vi.advanceTimersByTime(500));

    expect(FakeWebSocket.instances).toHaveLength(2);
    act(() => FakeWebSocket.instances[1]!.open());
    expect(result.current.status).toBe("open");
    expect(sentMessages(FakeWebSocket.instances[1]!)).toEqual([
      { type: "join_room", roomId: "general" },
    ]);
  });

  it("does not reconnect after 4401 and reports unauthorized", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useRoomSocket("general"));

    act(() => FakeWebSocket.instances[0]!.open());
    act(() => FakeWebSocket.instances[0]!.serverClose(4401));

    expect(result.current.status).toBe("unauthorized");
    act(() => vi.advanceTimersByTime(20_000));
    expect(FakeWebSocket.instances).toHaveLength(1);
  });

  it("queues messages while offline and flushes them after joining", () => {
    const { result } = renderHook(() => useRoomSocket("general"));
    const socket = FakeWebSocket.instances[0]!;

    act(() => {
      result.current.send({ type: "chat", roomId: "general", message: "hi" });
    });
    expect(socket.sent).toHaveLength(0);

    act(() => socket.open());

    expect(sentMessages(socket)).toEqual([
      { type: "join_room", roomId: "general" },
      { type: "chat", roomId: "general", message: "hi" },
    ]);
  });

  it("fans out server messages until a handler unsubscribes", () => {
    const { result } = renderHook(() => useRoomSocket("general"));
    const socket = FakeWebSocket.instances[0]!;
    const handler = vi.fn();
    let unsubscribe = () => {};

    act(() => {
      unsubscribe = result.current.subscribe(handler);
      socket.open();
      socket.receive({
        type: "presence",
        roomId: "general",
        members: [{ userId: "alice-id", username: "Alice" }],
      });
    });

    expect(handler).toHaveBeenCalledWith({
      type: "presence",
      roomId: "general",
      members: [{ userId: "alice-id", username: "Alice" }],
    });

    act(() => {
      unsubscribe();
      socket.receive({
        type: "joined",
        roomId: "general",
        shapes: [],
        members: [],
      });
    });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("closes the socket on unmount and keeps exactly one socket in strict mode", () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <StrictMode>{children}</StrictMode>
    );
    const { unmount } = renderHook(() => useRoomSocket("general"), { wrapper });
    const latest = FakeWebSocket.instances.at(-1)!;

    for (const socket of FakeWebSocket.instances) {
      if (socket !== latest)
        expect(socket.readyState).toBe(FakeWebSocket.CLOSED);
    }

    unmount();

    expect(latest.readyState).toBe(FakeWebSocket.CLOSED);
  });
});
