import "dotenv/config";
import { clientUrl } from "./config.js";
import { closeDb } from "./db.js";
import { refreshSampleData } from "./seed/sample-data.js";

try {
  console.log(await refreshSampleData(clientUrl()));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await closeDb();
}
