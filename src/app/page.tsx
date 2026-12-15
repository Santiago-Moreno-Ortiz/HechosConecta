import { DevelopmentNotice } from "@/components/development-notice";
import { initialSettings } from "@/modules/settings/defaults";

export default function Home() {
  return <DevelopmentNotice name={initialSettings.platformName} />;
}
