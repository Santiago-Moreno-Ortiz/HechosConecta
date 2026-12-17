import { DevelopmentNotice } from "@/components/development-notice";
import { brand } from "@/modules/settings/brand";

export default async function Home() {
  return <DevelopmentNotice name={(await brand()).platformName} />;
}
