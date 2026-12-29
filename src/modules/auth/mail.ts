import nodemailer from "nodemailer";
import { z } from "zod";
import { settings } from "./config";

export function resetMailer() {
  const { origin, local } = settings();
  const host = z.string().min(1).parse(process.env.SMTP_HOST);
  const port = z.coerce.number().int().min(1).max(65535).parse(process.env.SMTP_PORT);
  const from = z.email().parse(process.env.SMTP_FROM);
  // El segundo loopback se reserva al buzón aislado de la suite de integración.
  const testCapture = process.env.HECHOS_TEST_MAILPIT === "1" && host === "127.0.0.2";
  const capture = local && port === 1025 && (host === "127.0.0.1" || testCapture);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;
  if (!capture && (!user || !pass)) throw new Error("Falta configurar SMTP.");
  if (capture && (user || pass)) throw new Error("Mailpit local no utiliza credenciales.");
  const transport = nodemailer.createTransport({
    host, port, secure: !capture && port === 465, requireTLS: !capture,
    auth: capture ? undefined : { user, pass }, connectionTimeout: 4000, socketTimeout: 5000,
  });
  return {
    verify: () => transport.verify(),
    async send(to: string, token: string) {
      await transport.sendMail({ from, to, subject: "Restablecer contraseña",
        text: "Para elegir una nueva contraseña, abre este enlace durante los próximos 15 minutos.\n" +
          origin + "/restablecer-contrasena#" + encodeURIComponent(token) });
    },
  };
}
