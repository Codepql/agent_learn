import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** 从项目根、service、src 依次加载，后者覆盖前者 */
export function loadEnv() {
  dotenv.config({ path: path.join(__dirname, "../../../.env") });
  dotenv.config({ path: path.join(__dirname, "../../.env") });
  dotenv.config({ path: path.join(__dirname, "../.env") });
}
