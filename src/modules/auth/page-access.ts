import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { database } from "../../lib/database";
import { requireActiveUser } from "./access";
import { AccessError } from "./policy";

export const pageUser = cache(async (page: "change" | "admin" | "member" | "account") => {
  const user = await requireActiveUser(await headers(), database()).catch(error => {
    if (error instanceof AccessError) redirect("/login");
    throw error;
  });
  if (page !== "change" && user.temporaryUntil) redirect("/cambiar-contrasena");
  if (page === "admin" && user.role !== "admin") redirect("/inicio");
  if (page === "member" && user.role !== "user") redirect("/admin");
  return user;
});
