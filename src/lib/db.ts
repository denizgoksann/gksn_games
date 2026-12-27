import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client";

export function createClient() {
  const url = new URL(process.env.DATABASE_URL || "mysql://root:local@127.0.0.1:3306/gksn_games");
  if (url.protocol !== "mysql:") throw new Error("DATABASE_URL must use mysql://");
  const adapter = new PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port || "3306"),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    connectionLimit: 5,
  });
  return new PrismaClient({ adapter });
}

const globalDb = globalThis as typeof globalThis & { gksnPrisma?: PrismaClient };
export const db = globalDb.gksnPrisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalDb.gksnPrisma = db;
