import { z } from "zod";

export const slugParamSchema = z
  .string()
  .trim()
  .regex(
    /^[a-z0-9-]{3,20}$/,
    "Slug must be 3-20 lowercase letters, numbers, or hyphens",
  );

export const createRoomSchema = z.object({
  slug: slugParamSchema,
  name: z
    .string()
    .trim()
    .max(60, "Room name must be at most 60 characters")
    .optional()
    .transform((value) => (value === "" ? undefined : value)),
});
