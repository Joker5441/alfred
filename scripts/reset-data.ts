/**
 * npm run reset-data
 * Rebuilds data/alfred-db.json from the fictional seed, dated relative to today.
 * (The app must be restarted or refreshed afterwards.)
 */
import { resetState, dataFilePath } from "@/server/store";

resetState().then((state) => {
  console.log(`Alfred demo data reset for ${state.meta.anchorDate} → ${dataFilePath}`);
});
