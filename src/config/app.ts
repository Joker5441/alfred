/**
 * Application-wide configuration. Change names and switches here rather than
 * hunting through components.
 */
export const appConfig = {
  name: "Alfred",
  version: "1.7.0",
  ownerName: "Shalin",
  /** While true, the UI labels data and integrations as demonstration content. */
  demoMode: true,
  /** Bump when the shape of AlfredState changes; old data files are then re-seeded. */
  schemaVersion: 1,
  /** Where the local database lives, relative to the project folder. */
  dataFile: "data/alfred-db.json",
  scenarioName: "Fictional demo scenario v1",
  locale: "en-GB",
} as const;
