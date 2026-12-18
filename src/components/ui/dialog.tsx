"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { X } from "lucide-react";

export function Dialog({ title, close, children, busy, restoreFocus, description }: {
  title: string;
  close: () => void;
  children: ReactNode;
  busy: boolean;
  restoreFocus: RefObject<HTMLElement | null>;
  description?: string;
}) {
  const headingId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const element = dialog.current;
    const trigger = restoreFocus.current;
    element?.showModal();
    return () => {
      element?.close();
      if (trigger?.isConnected) trigger.focus();
      else document.getElementById("contenido")?.focus();
    };
  }, [restoreFocus]);

  useEffect(() => {
    heading.current?.focus();
  }, [title]);

  return (
    <dialog
      aria-labelledby={headingId}
      aria-describedby={description ? headingId + "-description" : undefined}
      role={description ? "alertdialog" : undefined}
      className="modal"
      ref={dialog}
      onCancel={event => {
        event.preventDefault();
        close();
      }}
    >
      <header className="modal-header">
        <h2 id={headingId} ref={heading} tabIndex={-1}>{title}</h2>
        <button type="button" className="icon-button" onClick={close} disabled={busy} aria-label="Cerrar ventana">
          <X size={20} aria-hidden="true" />
        </button>
      </header>
      <div className="modal-body">
        {description && <p id={headingId + "-description"}>{description}</p>}
        {children}
      </div>
    </dialog>
  );
}
