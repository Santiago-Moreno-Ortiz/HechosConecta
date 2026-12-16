import { pageUser } from "@/modules/auth/page-access";
import { UsersPanel } from "./users-panel";

export default async function Page() {
  await pageUser("admin");
  return <UsersPanel />;
}
