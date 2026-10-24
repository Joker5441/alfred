import { SettingsView } from "@/components/settings/settings-view";
import { appConfig } from "@/config/app";
import { claudeConfigured } from "@/server/assistant";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return <SettingsView claudeReady={claudeConfigured()} dataFile={appConfig.dataFile} />;
}
