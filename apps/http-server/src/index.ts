import "dotenv/config";
import { createApp } from "./app";
import { PORT } from "./config/env";

export const app = createApp();

export const server = app.listen(PORT, function () {
  console.log(`Server is listening on port: ${PORT}`);
});
