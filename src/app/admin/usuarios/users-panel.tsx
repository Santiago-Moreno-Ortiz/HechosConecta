"use client";
import { Download, Upload, UserPlus } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Button, EmptyState, ErrorState, LoadingState, PageHeader, StatCard } from "@/components/ui/elements";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import type { Member } from "@/modules/users/query";
import { TemporaryCredentials } from "./temporary-credentials";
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
async function api<Result>(path: string, init?: RequestInit): Promise<Result> {
  const res = await fetch(base + path, { cache: "no-store", ...init });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.error || "No se pudo completar la operación.");
  return data as Result;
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
  const opener = useRef<HTMLElement | null>(null);
  const [listError, setListError] = useState("");
  const [file, choose] = useState<File>(),
    [preview, showRows] = useState<CsvRow[]>([]),
    [progress, setProgress] = useState("");
  const params = new URLSearchParams(query),
    page = Number(params.get("page")),
    size = Number(params.get("size"));
  useEffect(() => {
    const request = new AbortController();
    const options = { signal: request.signal };
    Promise.all([
      api<{ rows: Member[]; count: number }>("?" + query, options),
      api<Record<string, number>>("/stats", options),
    ])
      .then(([list, summary]) => {
        if (!request.signal.aborted) {
          setRows(list.rows);
          total(list.count);
          setStats(summary);
        }
      })
      .catch((e) => {
        if (!request.signal.aborted) {
          setListError(e instanceof Error ? e.message : "No se pudo cargar el listado de cuentas.");
          setRows([]);
        }
      })
      .finally(() => {
        if (!request.signal.aborted) load(false);
      });
    return () => request.abort();
  }, [query, version]);
  function reload() {
    setListError("");
    load(true);
    refresh(value => value + 1);
  }
  function show(mode: string, trigger: HTMLElement) {
    opener.current = trigger;
    fail("");
    notify("");
    open(mode);
  }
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
    if (next.toString() === query) return;
    setListError("");
    load(true);
    setQuery(next.toString());
    fail("");
  }
  async function inspect(row: Member, trigger: HTMLElement) {
    opener.current = trigger;
    await run(async () => {
      const d = await api<{ user: Member; history: History[] }>("/" + row.id);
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
      const result = await api<Partial<Secret>>(path, {
        method: mode === "edit" ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      reload();
      notify("Operación completada.");
      if (result.temporaryPassword && result.email && result.temporaryUntil) {
        reveal({
          temporaryPassword: result.temporaryPassword,
          email: result.email,
          temporaryUntil: result.temporaryUntil,
        });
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
        api<{ rows: CsvRow[] }>("/import/" + path, {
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
        reload();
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
    <section className="users">
      <PageHeader
        title="Gestión de usuarios"
        description="Consulta las cuentas y gestiona el acceso de los participantes."
        actions={
          <>
            <Button variant="primary" onClick={event => show("create", event.currentTarget)}>
              <UserPlus size={18} aria-hidden="true" /> Nuevo usuario
            </Button>
            <Button onClick={event => show("import", event.currentTarget)}>
              <Upload size={18} aria-hidden="true" /> Importar usuarios
            </Button>
            <Button
              disabled={busy}
              onClick={() => void run(async () => {
                const response = await fetch(base + "/export?" + query, { cache: "no-store" });
                if (!response.ok) throw new Error((await response.json()).error);
                const url = URL.createObjectURL(await response.blob());
                const link = document.createElement("a");
                link.href = url;
                link.download = "participantes.csv";
                link.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                notify("Exportación descargada.");
              })}
            >
              <Download size={18} aria-hidden="true" /> Exportar usuarios
            </Button>
          </>
        }
      />
      <dl className="stats-strip" aria-label="Estadísticas de participantes">
        {["total", "personal", "pending", "expired", "disabled"].map(key => (
          <StatCard key={key} label={labels[key]} value={stats[key] ?? "—"} />
        ))}
      </dl>
      <form className="filters" aria-label="Filtrar cuentas" onSubmit={filters}>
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
      <p className="operation-status" role="status">{!mode && message}</p>
      {!mode && error && <p className="field-error" role="alert">{error}</p>}
      {loading && <LoadingState message="Cargando cuentas…" />}
      {!loading && listError && <ErrorState message={listError} retry={reload} />}
      {!listError && (rows.length ? (
        <>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Listado de cuentas">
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
                    <th key={t} scope="col">{t}</th>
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
                    <td><Badge tone={r.banned?"warning":"success"}>{r.banned ? "Desactivada" : "Habilitada"}</Badge></td>
                    <td>{labels[r.activation]}</td>
                    <td>{date(r.createdAt)}</td>
                    <td>{date(r.lastLogin)}</td>
                    <td>
                      <Button
                        type="button"
                        aria-label={`Ver detalle de ${r.name}`}
                        aria-disabled={busy}
                        onClick={event => void inspect(r, event.currentTarget)}
                      >
                        Ver detalle
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav className="pagination" aria-label="Paginación de cuentas">
            {[-1, 1].map(step => (
              <Button
                key={step}
                aria-disabled={loading || (step < 0 ? page <= 1 : page * size >= count)}
                onClick={() => {
                  if (loading || (step < 0 ? page <= 1 : page * size >= count)) return;
                  params.set("page", String(page + step));
                  load(true);
                  setQuery(params.toString());
                }}
              >
                {step < 0 ? "Anterior" : "Siguiente"}
              </Button>
            ))}
            <span>Página {page} de {Math.max(1, Math.ceil(count / size))}</span>
          </nav>
        </>
      ) : !loading && <EmptyState title="No se encontraron cuentas" message="Prueba con otro nombre, correo o filtro." />)}
      {mode && (
        <Dialog
          title={titles[mode]}
          close={close}
          busy={busy}
          restoreFocus={opener}
          description={mode === "deactivate"
            ? "El participante perderá el acceso. Su historial seguirá disponible."
            : undefined}
        >
          {error && <p id="user-form-error" className="field-error" role="alert">{error}</p>}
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
              {history.length ? (
                <ul className="history">
                  {history.map((event, index) => (
                    <li key={index}>
                      <strong>{labels[event.event] ?? "Operación de cuenta"}</strong>
                      <span>{date(event.createdAt)} · {event.actor?.name ?? "Sistema"}</span>
                    </li>
                  ))}
                </ul>
              ) : <p>No hay operaciones registradas en esta cuenta.</p>}
            </>
          )}
          {mode === "secret" && secret && (
            <TemporaryCredentials
              email={secret.email}
              password={secret.temporaryPassword}
              expires={date(secret.temporaryUntil)}
            />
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
                  <div className="table-scroll preview" role="region" aria-label="Vista previa del CSV" tabIndex={0}>
                    <table>
                      <caption className="sr-only">Registros del archivo</caption>
                      <thead><tr><th scope="col">Fila</th><th scope="col">Participante</th><th scope="col">Resultado</th></tr></thead>
                      <tbody>
                        {preview.map(row => (
                          <tr key={row.row}>
                            <td>{row.row}</td><td>{row.name}<small>{row.email}</small></td>
                            <td>{row.error || (row.created ? "Creado" : "Válido")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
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
            <form key={mode} onSubmit={save} aria-describedby={error ? "user-form-error" : undefined}>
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
              <div className="actions">
                <Button type="button" onClick={close} disabled={busy}>Cancelar</Button>
                <Button variant={mode === "deactivate" ? "danger" : "primary"} disabled={busy}>
                  {busy ? "Guardando…" : mode === "deactivate" ? "Desactivar cuenta" : "Confirmar"}
                </Button>
              </div>
            </form>
          )}
        </Dialog>
      )}
    </section>
  );
}
