"use client";

import {
  createContext, useContext, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode,
} from "react";
import { Check, ChevronDown, Monitor, Moon, Sun } from "lucide-react";
import { appearanceCookie, themes, type Theme } from "../../modules/settings/appearance";

const labels = { system: "Sistema", light: "Claro", dark: "Oscuro" };
const icons = { system: Monitor, light: Sun, dark: Moon };
const Preferences = createContext<{
  theme: Theme;
  busy: boolean;
  change: (value: Theme) => Promise<void>;
} | null>(null);

export function Appearance({ initial, account, children }: {
  initial: Theme;
  account: boolean;
  children: ReactNode;
}) {
  const [theme, setTheme] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function change(value: Theme) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (account) {
        const response = await fetch("/api/preferences/theme", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ theme: value }),
        });
        if (!response.ok) throw new Error("No se pudo guardar el tema.");
      } else {
        const secure = location.protocol === "https:" ? ";Secure" : "";
        document.cookie = `${appearanceCookie}=${value};Path=/;Max-Age=31536000;SameSite=Lax${secure}`;
      }
      document.documentElement.dataset.theme = value;
      setTheme(value);
    } catch {
      setError("No se ha podido guardar el tema. Vuelve a intentarlo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Preferences.Provider value={{ theme, busy, change }}>
      {children}
      <div className="notifications" role="alert">{error}</div>
    </Preferences.Provider>
  );
}

export function ThemeSwitcher() {
  const appearance = useContext(Preferences);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<Array<HTMLButtonElement | null>>([]);
  const [openingIndex, setOpeningIndex] = useState<number | null>(null);
  const open = openingIndex !== null;

  useEffect(() => {
    if (openingIndex === null) return;
    items.current[openingIndex]?.focus();

    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        setOpeningIndex(null);
      }
    }

    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [openingIndex]);

  if (!appearance) throw new Error("Falta el proveedor de apariencia.");
  const { theme, busy, change } = appearance;
  const Icon = icons[theme];

  function close() {
    setOpeningIndex(null);
    trigger.current?.focus();
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }

    if (event.key === "Tab" && event.shiftKey) {
      event.preventDefault();
      close();
      return;
    }

    if (event.altKey || event.ctrlKey || event.metaKey) return;

    const neighbours: Record<string, number> = {
      ArrowDown: (index + 1) % themes.length,
      ArrowUp: (index + themes.length - 1) % themes.length,
      Home: 0,
      End: themes.length - 1,
    };
    const next = neighbours[event.key] ?? (event.key.length === 1
      ? themes.findIndex(option => labels[option][0].toLowerCase() === event.key.toLowerCase())
      : -1);
    if (next < 0) return;
    event.preventDefault();
    items.current[next]?.focus();
  }

  return (
    <div className="switcher" ref={root}>
      <button
        type="button"
        className="theme-trigger"
        ref={trigger}
        aria-label={`Tema de la interfaz: ${labels[theme]}`}
        aria-haspopup="menu"
        aria-controls={id}
        aria-expanded={open}
        aria-disabled={busy}
        aria-busy={busy}
        onClick={() => {
          if (!busy) setOpeningIndex(open ? null : 0);
        }}
        onKeyDown={event => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          if (!busy) setOpeningIndex(event.key === "ArrowDown" ? 0 : themes.length - 1);
        }}
      >
        <Icon size={18} aria-hidden="true" />
        {labels[theme]}
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      <div
        id={id}
        className="theme-menu"
        role="menu"
        aria-label="Tema de la interfaz"
        hidden={!open}
        onBlur={event => {
          if (event.relatedTarget !== trigger.current && !event.currentTarget.contains(event.relatedTarget)) {
            setOpeningIndex(null);
          }
        }}
      >
        {themes.map((option, index) => {
          const OptionIcon = icons[option];
          return (
            <button
              key={option}
              type="button"
              role="menuitemradio"
              aria-checked={option === theme}
              tabIndex={-1}
              ref={element => { items.current[index] = element; }}
              onKeyDown={event => navigate(event, index)}
              onClick={() => {
                close();
                if (option !== theme) void change(option);
              }}
            >
              <OptionIcon size={18} aria-hidden="true" />
              {labels[option]}
              {option === theme && <Check size={17} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Comparte el mismo estado y persistencia que el selector de la cabecera. */
export function ThemePreference() {
  const appearance = useContext(Preferences);
  if (!appearance) throw new Error("Falta el proveedor de apariencia.");
  return <fieldset className="privacy-theme"><legend>Tema visual</legend>
    <p>Elige la apariencia de tu cuenta. Esta preferencia no es un consentimiento.</p>
    {themes.map(value => <label key={value}><input type="radio" name="account-theme" value={value} checked={appearance.theme === value} disabled={appearance.busy} onChange={() => void appearance.change(value)} /> {labels[value]}</label>)}
  </fieldset>;
}
