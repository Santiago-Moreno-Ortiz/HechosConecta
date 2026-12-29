"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, BriefcaseBusiness, FileSpreadsheet, Scale, History, ChevronDown, Film, Home, LayoutDashboard, Menu, PanelLeftClose, PanelLeftOpen, Palette, UserRound, UsersRound, X } from "lucide-react";
import { ThemeSwitcher } from "../theme/switcher";
import { Avatar } from "../ui/elements";
import { AuthForm } from "../auth-form";
import { BrandName } from "../institutional-identity";

const adminLinks = [
  { url: "/admin", title: "Resumen", icon: LayoutDashboard },
  { url: "/admin/usuarios", title: "Usuarios", icon: UsersRound },
  { url: "/admin/multimedia", title: "Multimedia", icon: Film },
  { url: "/admin/formacion", title: "Formación", icon: BookOpen },
  { url: "/admin/empleo", title: "Empleo", icon: BriefcaseBusiness },
  { url: "/admin/informes", title: "Informes", icon: FileSpreadsheet },
  { url: "/admin/cumplimiento-legal", title: "Cumplimiento legal", icon: Scale },
  { url: "/admin/personalizacion", title: "Personalización", icon: Palette },
];
const participantLinks = [
  { url: "/inicio", title: "Inicio", icon: Home },
  { url: "/formacion", title: "Formación", icon: BookOpen },
  { url: "/empleo", title: "Empleo", icon: BriefcaseBusiness },
  { url: "/historial", title: "Historial", icon: History },
];

function AccountMenu({ name, admin }: { name: string; admin: boolean }) {
  const details = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);

  useEffect(() => {
    function dismiss(event: PointerEvent) {
      const menu = details.current;
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) {
        if (menu.contains(document.activeElement)) summary.current?.focus();
        menu.open = false;
      }
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);

  function close() {
    if (details.current) details.current.open = false;
    summary.current?.focus();
  }

  return (
    <details
      className="account"
      ref={details}
      onKeyDown={event => {
        if (event.key === "Escape" && details.current?.open) {
          event.preventDefault();
          close();
        }
      }}
    >
      <summary ref={summary} aria-label="Menú de cuenta">
        <span className="avatar" aria-hidden="true"><UserRound size={19} /></span>
        <ChevronDown size={15} aria-hidden="true" />
      </summary>
      <div className="account-pop">
        <div className="account-identity"><Avatar name={name} /><strong>{name}</strong></div>
        {!admin && <Link href="/inicio#perfil" onClick={close}>Mi perfil</Link>}
        <Link href="/cuenta/privacidad" onClick={close}>Privacidad y derechos</Link>
        <Link href="/cambiar-contrasena" onClick={close}>Cambiar contraseña</Link>
        <AuthForm mode="logout" />
      </div>
    </details>
  );
}

export function Workspace({ name, platform, logo, footer, admin, children }: {
  name: string;
  platform: string;
  logo?: string;
  footer?: ReactNode;
  admin: boolean;
  children: ReactNode;
}) {
  const path = usePathname();
  const [compact, setCompact] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const isCurrent = (url: string) => path === url || (url !== "/admin" && url !== "/inicio" && Boolean(path?.startsWith(`${url}/`)));
  const current = adminLinks.find(item => isCurrent(item.url))?.title;

  function closeDrawer(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    drawer.current?.close();
    if (event.currentTarget.pathname !== path) {
      requestAnimationFrame(() => document.getElementById("contenido")?.focus());
    }
  }

  function navigation(id: string) {
    return (
      <nav id={id} aria-label="Secciones administrativas">
        {adminLinks.map(({ url, title, icon: Icon }) => (
          <Link
            key={url}
            title={title}
            aria-label={title}
            aria-current={isCurrent(url) ? "page" : undefined}
            href={url}
            onClick={id === "secciones-movil" ? closeDrawer : undefined}
          >
            <Icon size={20} aria-hidden="true" /><span>{title}</span>
          </Link>
        ))}
      </nav>
    );
  }

  function participantNavigation(mobile = false) {
    return <nav className={mobile ? "participant-drawer-nav" : "participant-nav"} aria-label="Secciones del participante">
      {participantLinks.map(({ url, title, icon: Icon }) => <Link key={url} href={url} aria-current={isCurrent(url) ? "page" : undefined} onClick={mobile ? closeDrawer : undefined}>
        <Icon size={18} aria-hidden="true" /><span>{title}</span>
      </Link>)}
    </nav>;
  }

  return (
    <div className={`workspace ${admin ? "administrative" : "participant"}${compact ? " compact" : ""}`}>
      {admin && (
        <aside className="rail">
          <Link href="/admin" className="rail-brand"><BrandName name={platform} logo={logo} /></Link>
          {navigation("secciones")}
          <button
            type="button"
            className="rail-toggle"
            aria-label={compact ? "Expandir navegación" : "Contraer navegación"}
            aria-expanded={!compact}
            aria-controls="secciones"
            onClick={() => setCompact(value => !value)}
          >
            {compact ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
            <span>Contraer</span>
          </button>
        </aside>
      )}
      <div className="column">
        <header className="toolbar">
          {admin ? (
            <>
              <Link href="/admin" className="mobile-brand"><BrandName name={platform} logo={logo} inline /></Link>
              <button
                type="button"
                className="icon-button mobile-nav"
                aria-label="Abrir navegación"
                aria-haspopup="dialog"
                onClick={() => drawer.current?.showModal()}
              >
                <Menu size={22} aria-hidden="true" />
              </button>
              <nav className="crumb" aria-label="Ruta de navegación">
                {path === "/admin" ? <span aria-current="page">Administración</span> : (
                  <>
                    <Link href="/admin">Administración</Link>
                    <span aria-hidden="true">/</span>
                    <span aria-current="page">{current}</span>
                  </>
                )}
              </nav>
            </>
          ) : (
            <>
              <Link href="/inicio" className="participant-brand"><BrandName name={platform} logo={logo} inline /></Link>
              {participantNavigation()}
              <button type="button" className="icon-button participant-menu" aria-label="Abrir navegación" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}><Menu size={22} aria-hidden="true" /></button>
            </>
          )}
          <ThemeSwitcher />
          <AccountMenu name={name} admin={admin} />
        </header>
        <main id="contenido" tabIndex={-1} className="canvas">{children}</main>
        {footer}
      </div>
      <dialog ref={drawer} className="drawer" aria-label={admin ? "Navegación administrativa" : "Navegación del participante"}>
          <header>
            <div className="drawer-brand"><BrandName name={platform} logo={logo} inline /></div>
            <button type="button" className="icon-button" aria-label="Cerrar navegación" onClick={() => drawer.current?.close()}>
              <X size={20} aria-hidden="true" />
            </button>
          </header>
          {admin ? navigation("secciones-movil") : participantNavigation(true)}
        </dialog>
    </div>
  );
}
