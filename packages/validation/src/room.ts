import { z } from "zod";

export const createRoomSchema = z.object({
  slug: z.string().min(3).max(20),
});
