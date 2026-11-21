import { SettingsView } from "@/components/settings/settings-view";
import { appConfig } from "@/config/app";
import { claudeConfigured } from "@/server/assistant";
import { dataFilePath } from "@/server/store";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return <SettingsView claudeReady={claudeConfigured()} dataFile={process.env.ALFRED_DATA_DIR ? dataFilePath : appConfig.dataFile} />;
}
