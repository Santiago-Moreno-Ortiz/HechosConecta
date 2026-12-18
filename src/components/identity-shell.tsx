import type { ReactNode } from "react";
import { brand } from "@/modules/settings/brand";
import { institutionAttribution } from "@/modules/settings/defaults";
import { publicAsset } from "@/modules/settings/institution";
import { ThemeSwitcher } from "@/components/theme/switcher";
import { Arches } from "@/components/ui/elements";
import { BrandName, InstitutionalFooter, WelcomeImage } from "@/components/institutional-identity";

export async function IdentityShell({ children, brandAsHeading = false }: { children: ReactNode; brandAsHeading?: boolean }) {
  const settings = await brand();
  const { platformName, slogan, welcomeTitle, welcomeText, logoId, loginBackgroundId } = settings;
  const identity = <BrandName name={platformName} logo={publicAsset(logoId)} />;
  return (
    <div className="access-page">
      <header className={`masthead${brandAsHeading ? " masthead-theme-only" : ""}`}>
        {!brandAsHeading && identity}
        <ThemeSwitcher />
      </header>
      <main id="contenido" tabIndex={-1} className="access-layout">
        <div className={`welcome${loginBackgroundId ? " with-institution-image" : ""}`}>
          <WelcomeImage id={loginBackgroundId} />
          <div className="welcome-copy">
            <p className="institution">{slogan || institutionAttribution}</p>
            <p className="welcome-title">{welcomeTitle}</p>
            {welcomeText && <p className="institution-copy">{welcomeText}</p>}
          </div>
          {!loginBackgroundId && <Arches />}
        </div>
        <section className="form-pane">
          {brandAsHeading && <h1 className="page-brand">{identity}</h1>}
          {children}
        </section>
      </main>
      <InstitutionalFooter settings={settings} />
    </div>
  );
}
