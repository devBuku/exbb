-- Copy existing rect shape rows from Chat into Shape without deleting source rows.
INSERT INTO "Shape" ("id", "roomId", "authorId", "type", "data", "createdAt")
SELECT
  gen_random_uuid()::text,
  c."roomId",
  c."userId",
  'RECT'::"ShapeType",
  c."message"::jsonb,
  c."createdAt"
FROM "Chat" c
WHERE c."message" ~ '^\s*\{'
  AND pg_input_is_valid(c."message", 'jsonb')
  AND (c."message"::jsonb ->> 'type') = 'rect';
