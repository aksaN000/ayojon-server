import "dotenv/config";
import { clientUrl } from "./config.js";
import { closeDb } from "./db.js";
import { refreshSampleData } from "./seed/sample-data.js";
import { hideSamples, isLive } from "./services/site.js";

try {
  console.log(await refreshSampleData(clientUrl()));
  if (await isLive()) console.log("Ayojon is live, so the new sample data was hidden:", await hideSamples());
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await closeDb();
}
