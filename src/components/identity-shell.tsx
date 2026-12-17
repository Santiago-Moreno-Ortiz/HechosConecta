import type { ReactNode } from "react";
import { brand } from "@/modules/settings/brand";
import { ThemeSwitcher } from "@/components/theme/switcher";
import { Arches } from "@/components/ui/elements";

export async function IdentityShell({ children }: { children: ReactNode }) {
  const { platformName, organisation, location, slogan, welcome } = await brand();
  return (
    <div className="access-page">
      <header className="masthead">
        <span className="wordmark">{platformName}</span>
        <ThemeSwitcher />
      </header>
      <main id="contenido" tabIndex={-1} className="access-layout">
        <div className="welcome">
          <p className="institution">{organisation} · {location}</p>
          <p className="welcome-title">{slogan || welcome}</p>
          <Arches />
        </div>
        <section className="form-pane">{children}</section>
      </main>
    </div>
  );
}
