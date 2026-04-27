import { loadEnv } from "./config/env.js";
import { createApp } from "./app.js";

loadEnv();

const app = createApp();
const port = Number(process.env.PORT) || 3001;
app.listen(port, () => {
  console.log(`http://localhost:${port}`);
});
