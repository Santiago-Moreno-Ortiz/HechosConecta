"use client";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import type { Member } from "@/modules/users/query";
import "./users.css";

const base = "/api/admin/users";
const labels: Record<string, string> = {
  total: "Participantes",
  personal: "Contraseña personal",
  pending: "Cambio pendiente",
  expired: "Temporal caducada",
  disabled: "Desactivados",
  "account.created": "Alta de participante",
  "account.imported": "Importación",
  "credential.renewed": "Credenciales renovadas",
  "account.edited": "Edición de datos",
  "email.changed": "Cambio de correo",
  "account.reactivated": "Reactivación",
  "account.deactivated": "Desactivación",
  "sessions.revoked": "Sesiones revocadas",
  "password.changed": "Cambio de contraseña",
  "password.recovered": "Recuperación",
  "admin.created": "Alta administrativa",
};
const date = (s: string | null) =>
  s
    ? new Date(s).toLocaleString("es-ES", { timeZone: "Europe/Madrid" })
    : "Sin registrar";
type CsvRow = {
  created?: boolean;
  row: number;
  name: string;
  email: string;
  error: string;
};
type History = {
  event: string;
  createdAt: string;
  actor: { name: string } | null;
};
type Secret = {
  temporaryPassword: string;
  email: string;
  temporaryUntil: string;
};
async function api(path: string, init?: RequestInit) {
  const res = await fetch(base + path, { cache: "no-store", ...init });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.error || "No se pudo completar la operación.");
  return data;
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <h2 id="dialog-title">{title}</h2>
        <button onClick={close} aria-label="Cerrar ventana">
          Cerrar
        </button>
      </header>
      {children}
    </dialog>
  );
}
const titles: Record<string, string> = {
  create: "Nuevo usuario",
  detail: "Detalle de cuenta",
  edit: "Editar participante",
  deactivate: "Desactivar participante",
  reactivate: "Reactivar participante",
  "reset-temporary-password": "Renovar credenciales",
  import: "Importar usuarios",
  secret: "Credenciales temporales",
};
export function UsersPanel() {
  const [query, setQuery] = useState("page=1&size=20"),
    [version, refresh] = useState(0);
  const [rows, setRows] = useState<Member[]>([]),
    [count, total] = useState(0),
    [stats, setStats] = useState<Record<string, number>>({});
  const [loading, load] = useState(true),
    [busy, work] = useState(false),
    [message, notify] = useState(""),
    [error, fail] = useState("");
  const [mode, open] = useState(""),
    [user, select] = useState<Member>(),
    [history, events] = useState<History[]>([]),
    [secret, reveal] = useState<Secret>();
  const [file, choose] = useState<File>(),
    [preview, showRows] = useState<CsvRow[]>([]),
    [progress, setProgress] = useState("");
  const params = new URLSearchParams(query),
    page = Number(params.get("page")),
    size = Number(params.get("size"));
  useEffect(() => {
    let live = true;
    Promise.all([api("?" + query), api("/stats")])
      .then(([list, summary]) => {
        if (live) {
          setRows(list.rows);
          total(list.count);
          setStats(summary);
        }
      })
      .catch((e) => {
        if (live) {
          fail(e.message);
          setRows([]);
        }
      })
      .finally(() => {
        if (live) load(false);
      });
    return () => {
      live = false;
    };
  }, [query, version]);
  function close() {
    if (busy) return;
    open("");
    reveal(undefined);
    choose(undefined);
    showRows([]);
    setProgress("");
    fail("");
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    work(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Vuelve a intentarlo.");
    } finally {
      work(false);
    }
  }
  function filters(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next = new URLSearchParams();
    new FormData(e.currentTarget).forEach((v, k) => next.set(k, String(v)));
    next.set("page", "1");
    if (next.toString() !== query) load(true);
    setQuery(next.toString());
    fail("");
  }
  async function inspect(row: Member) {
    await run(async () => {
      const d = await api("/" + row.id);
      select(d.user);
      events(d.history);
      open("detail");
    });
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    void run(async () => {
      if (mode === "create" && !data.name) delete data.name;
      const path =
        mode === "create"
          ? ""
          : "/" + user!.id + (mode === "edit" ? "" : "/" + mode);
      const result = await api(path, {
        method: mode === "edit" ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      refresh((v) => v + 1);
      notify("Operación completada.");
      if (result.temporaryPassword) {
        reveal(result);
        open("secret");
      } else open("");
    });
  }
  function importCsv(confirm: boolean) {
    void run(async () => {
      if (
        !file ||
        file.size > 1048576 ||
        !file.name.toLowerCase().endsWith(".csv")
      )
        throw new Error("Selecciona un CSV de hasta 1 MB.");
      const send = (path: string) =>
        api("/import/" + path, {
          method: "POST",
          headers: { "content-type": "text/csv" },
          body: file,
        });
      if (!confirm) {
        showRows((await send("preview")).rows);
        return;
      }
      const results: CsvRow[] = [];
      for (let offset = 0; offset < preview.length; offset += 10) {
        setProgress("Procesando desde el registro " + (offset + 1));
        results.push(...(await send("confirm?offset=" + offset)).rows);
        showRows([...results, ...preview.slice(results.length)]);
        refresh((v) => v + 1);
      }
      setProgress(
        "Importación finalizada. Altas: " +
          results.filter((r) => !r.error).length +
          " de " +
          results.length +
          ".",
      );
      choose(undefined);
    });
  }
  return (
    <main className="users">
      <nav>
        <Link href="/admin">← Administración</Link>
      </nav>
      <header>
        <div>
          <h1>Gestión de usuarios</h1>
          <p>Consulta las cuentas y gestiona el acceso de los participantes.</p>
        </div>
        <div className="actions">
          <button
            className="primary"
            onClick={() => {
              fail("");
              open("create");
            }}
          >
            Nuevo usuario
          </button>
          <button
            onClick={() => {
              fail("");
              open("import");
            }}
          >
            Importar usuarios
          </button>
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                const response = await fetch(base + "/export?" + query, {
                  cache: "no-store",
                });
                if (!response.ok)
                  throw new Error((await response.json()).error);
                const url = URL.createObjectURL(await response.blob());
                const link = document.createElement("a");
                link.href = url;
                link.download = "participantes.csv";
                link.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                notify("Exportación descargada.");
              })
            }
          >
            Exportar usuarios
          </button>
        </div>
      </header>
      <section className="metrics" aria-label="Estadísticas de participantes">
        {["total", "personal", "pending", "expired", "disabled"].map((k) => (
          <div key={k}>
            <span>{labels[k]}</span>
            <strong>{stats[k] ?? "—"}</strong>
          </div>
        ))}
      </section>
      <form className="filters" onSubmit={filters}>
        <label>
          Buscar
          <input name="q" placeholder="Nombre o correo" />
        </label>
        {Object.entries({
          role: [
            "Rol",
            ["", "Todos"],
            ["user", "Participante"],
            ["admin", "Administrador"],
          ],
          state: [
            "Cuenta",
            ["", "Todas"],
            ["enabled", "Habilitada"],
            ["disabled", "Desactivada"],
          ],
          activation: [
            "Activación",
            ["", "Todas"],
            ["personal", "Personal"],
            ["pending", "Pendiente"],
            ["expired", "Caducada"],
          ],
          sort: [
            "Ordenar por",
            ["createdAt", "Fecha de alta"],
            ["name", "Nombre"],
            ["email", "Correo"],
            ["lastLogin", "Último acceso"],
          ],
          dir: ["Orden", ["desc", "Descendente"], ["asc", "Ascendente"]],
          size: ["Por página", ["20", "20"], ["50", "50"], ["100", "100"]],
        }).map(([key, [label, ...opts]]) => (
          <label key={key}>
            {label}
            <select name={key}>
              {opts.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button>Aplicar</button>
      </form>
      <p role="status">{loading ? "Cargando cuentas…" : message}</p>
      {!mode && error && <p role="alert">{error}</p>}
      <div className="scroll">
        <table>
          <caption>Cuentas registradas · {count}</caption>
          <thead>
            <tr>
              {[
                "Nombre y correo",
                "Rol",
                "Cuenta",
                "Activación",
                "Alta",
                "Último acceso",
                "Acciones",
              ].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  <b>{r.name}</b>
                  <small>{r.email}</small>
                </td>
                <td>{r.role === "admin" ? "Administrador" : "Participante"}</td>
                <td>{r.banned ? "Desactivada" : "Habilitada"}</td>
                <td>{labels[r.activation]}</td>
                <td>{date(r.createdAt)}</td>
                <td>{date(r.lastLogin)}</td>
                <td>
                  <button disabled={busy} onClick={() => inspect(r)}>
                    Ver detalle
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!loading && !rows.length && (
        <p>No se encontraron cuentas con estos filtros.</p>
      )}
      <footer>
        {[-1, 1].map((n) => (
          <button
            key={n}
            disabled={loading || (n < 0 ? page <= 1 : page * size >= count)}
            onClick={() => {
              params.set("page", String(page + n));
              load(true);
              setQuery(params.toString());
            }}
          >
            {n < 0 ? "Anterior" : "Siguiente"}
          </button>
        ))}{" "}
        Página {page} de {Math.max(1, Math.ceil(count / size))}
      </footer>
      {mode && (
        <Modal key={mode} title={titles[mode]} close={close}>
          {error && <p role="alert">{error}</p>}
          {mode === "detail" && user && (
            <>
              <h3>{user.name}</h3>
              <p>
                {user.email} ·{" "}
                {user.role === "admin" ? "Administrador" : "Participante"}
              </p>
              <p>
                {user.banned ? "Desactivada" : "Habilitada"} ·{" "}
                {labels[user.activation]}
              </p>
              <p>
                Alta: {date(user.createdAt)}
                <br />
                Último acceso: {date(user.lastLogin)}
                {user.temporaryUntil && (
                  <>
                    <br />
                    Caducidad: {date(user.temporaryUntil)}
                  </>
                )}
              </p>
              {user.role === "user" && (
                <div className="actions">
                  {[
                    "edit",
                    ...(user.banned
                      ? ["reactivate"]
                      : ["reset-temporary-password", "deactivate"]),
                  ].map((k) => (
                    <button key={k} onClick={() => open(k)}>
                      {titles[k]}
                    </button>
                  ))}
                </div>
              )}
              <h3>Historial reciente</h3>
              {history.map((h, i) => (
                <p key={i}>
                  {labels[h.event] ?? "Operación de cuenta"} ·{" "}
                  {date(h.createdAt)} · {h.actor?.name ?? "Sistema"}
                </p>
              ))}
            </>
          )}
          {mode === "secret" && secret && (
            <>
              <p>
                Comunica estas credenciales por un canal privado. Solo se
                muestran una vez.
              </p>
              <p>
                {secret.email}
                <br />
                <code>{secret.temporaryPassword}</code>
              </p>
              <p>Caducan el {date(secret.temporaryUntil)}</p>
              <button
                onClick={() =>
                  run(async () => {
                    await navigator.clipboard.writeText(
                      secret.email + "\n" + secret.temporaryPassword,
                    );
                    setProgress("Credenciales copiadas.");
                  })
                }
              >
                Copiar credenciales
              </button>
              <p role="status">{progress}</p>
            </>
          )}
          {mode === "import" && (
            <>
              <a download="plantilla.csv" href={base + "/import/template"}>
                Descargar plantilla CSV
              </a>
              <p>
                Hasta 500 participantes. Tras el alta, genera las credenciales
                desde el detalle de cada cuenta.
              </p>
              <label>
                Archivo CSV
                <input
                  type="file"
                  accept=".csv"
                  disabled={busy}
                  onChange={(e) => {
                    choose(e.target.files?.[0]);
                    showRows([]);
                    setProgress("");
                  }}
                />
              </label>
              <button disabled={busy || !file} onClick={() => importCsv(false)}>
                Validar archivo
              </button>
              {preview.length > 0 && (
                <>
                  <p>
                    {preview.length} registros ·{" "}
                    {preview.filter((r) => !r.error).length} válidos ·{" "}
                    {preview.filter((r) => r.error).length} con incidencias ·{" "}
                    {
                      preview.filter(
                        (r) => r.error === "Duplicado en el archivo",
                      ).length
                    }{" "}
                    duplicados en el archivo ·{" "}
                    {
                      preview.filter((r) => r.error === "Correo ya registrado")
                        .length
                    }{" "}
                    ya registrados
                  </p>
                  <div className="preview">
                    {preview.map((r) => (
                      <p key={r.row}>
                        {r.row}. {r.name} {r.email} —{" "}
                        {r.error || (r.created ? "Creado" : "Válido")}
                      </p>
                    ))}
                  </div>
                  <button
                    disabled={busy || !file || !preview.some((r) => !r.error)}
                    onClick={() => importCsv(true)}
                  >
                    Confirmar altas válidas
                  </button>
                </>
              )}
              <p role="status">{progress}</p>
            </>
          )}
          {!["detail", "secret", "import"].includes(mode) && (
            <form onSubmit={save}>
              {["create", "edit"].includes(mode) && (
                <>
                  <label>
                    Nombre {mode === "create" ? "(opcional)" : ""}
                    <input
                      name="name"
                      maxLength={100}
                      defaultValue={mode === "edit" ? user?.name : ""}
                      required={mode === "edit"}
                    />
                  </label>
                  <label>
                    Correo electrónico
                    <input
                      name="email"
                      type="email"
                      required
                      defaultValue={mode === "edit" ? user?.email : ""}
                    />
                  </label>
                </>
              )}
              {mode === "deactivate" && (
                <p>
                  ¿Quieres desactivar esta cuenta? El participante perderá el
                  acceso y conservará su historial.
                </p>
              )}
              {["edit", "reactivate", "reset-temporary-password"].includes(
                mode,
              ) && (
                <>
                  <p>
                    {mode === "edit"
                      ? "Si cambias el correo, confirma tu contraseña."
                      : "Confirma tu contraseña para continuar."}{" "}
                    Al cambiar credenciales se cerrarán todas las sesiones del
                    participante.
                  </p>
                  <label>
                    Tu contraseña administrativa
                    <input
                      name="adminPassword"
                      type="password"
                      autoComplete="current-password"
                      required={mode !== "edit"}
                    />
                  </label>
                </>
              )}
              <button className="primary" disabled={busy}>
                {busy ? "Guardando…" : "Confirmar"}
              </button>
            </form>
          )}
        </Modal>
      )}
    </main>
  );
}
