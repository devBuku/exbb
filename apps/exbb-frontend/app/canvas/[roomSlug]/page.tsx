import { ProtectedGuard } from "@/components/SessionProvider";
import RoomCanvas from "@/components/RoomCanvas";

// The room slug is only known at request time, so this page loads on request.
export const instant = false;

export default async function CanvasPage({
  params,
}: {
  params: Promise<{ roomSlug: string }>;
}) {
  const { roomSlug } = await params;

  return (
    <ProtectedGuard>
      <RoomCanvas roomSlug={roomSlug} />
    </ProtectedGuard>
  );
}
