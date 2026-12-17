import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Button({ variant, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "danger";
}) {
  return <button className={[variant, className].filter(Boolean).join(" ")} {...props} />;
}

export function PageHeader({ title, description, actions }: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </header>
  );
}

export function Avatar({ name }: { name: string }) {
  const initials = name.trim().split(/\s+/).slice(0, 2)
    .map(part => Array.from(part)[0]).join("").toLocaleUpperCase("es");
  return <span className="avatar" aria-hidden="true">{initials}</span>;
}

export function StatCard({ label, value }: { label: string; value: ReactNode }) {
  return <div className="stat"><dt>{label}</dt><dd>{value}</dd></div>;
}

export function Arches() {
  return <div className="arches" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>;
}

export function Badge({ tone, children }: { tone: "success" | "warning"; children: ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function LoadingState({ message }: { message: string }) {
  return <div className="state" role="status"><span className="skeleton" aria-hidden="true" />{message}</div>;
}

export function EmptyState({ title, message }: { title: string; message: string }) {
  return <div className="state"><strong>{title}</strong><p>{message}</p></div>;
}

export function ErrorState({ message, retry }: { message: string; retry: () => void }) {
  return <div className="state"><p className="field-error" role="alert">{message}</p><Button type="button" onClick={retry}>Reintentar</Button></div>;
}
