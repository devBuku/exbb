/*
PLAN:
when i click and drag and the take up the mouse it will broadcast the coordinates to the server and then the server will broadcast it to everyone in the room and then everyone will draw it on their canvas
not like live broadcasting where i will draw it on my canvas and other people will see it live but rather when i take up the mouse it will broadcast the coordinates to the server and then the server will broadcast it to everyone in the room and then everyone will draw it on their canvas
because the second approach will strain the server and the network too much and it will be laggy and not smooth and it will be a bad experience for the users
 */

import RoomCanvas from "@/components/RoomCanvas";

export default async function CanvasPage({
  params,
}: {
  params: { roomSlug: string };
}) {
  const roomSlug = (await params).roomSlug;
  console.log(roomSlug);

  return <RoomCanvas roomSlug={roomSlug} />;
}
