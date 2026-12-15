import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import { PrismaClient } from "../generated/prisma/client";

const connectionUrl = z.url({ protocol: /^postgres(ql)?$/ });
const shared = globalThis as typeof globalThis & { hechosDatabase?: PrismaClient };

export function database() {
  if (!shared.hechosDatabase) {
    const connectionString = connectionUrl.parse(process.env.DATABASE_URL);
    const adapter = new PrismaPg({
      connectionString,
      max: 5,
      connectionTimeoutMillis: 2000,
      query_timeout: 3000,
    });
    shared.hechosDatabase = new PrismaClient({ adapter });
  }
  return shared.hechosDatabase;
}

export async function pingDatabase() {
  await database().$queryRaw`SELECT 1`;
}
