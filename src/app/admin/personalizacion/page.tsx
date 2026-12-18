import { pageUser } from "@/modules/auth/page-access";
import { editorState, institutionHistory } from "@/modules/settings/manage";
import { SettingsEditor } from "./settings-editor";

export default async function CustomizationPage() {
  await pageUser("admin");
  const [published, history] = await Promise.all([editorState(), institutionHistory()]);
  return <SettingsEditor initial={published} history={history} />;
}
