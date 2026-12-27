import { readFileSync } from "node:fs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client";

export function createClient() {
  const url = new URL(process.env.DATABASE_URL || "mysql://root:local@127.0.0.1:3306/gksn_games");
  if (url.protocol !== "mysql:") throw new Error("DATABASE_URL must use mysql://");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const local = ["localhost", "127.0.0.1", "::1"].includes(host);
  const caPath = process.env.MYSQL_TLS_CA_FILE || url.searchParams.get("sslcert");
  const rsaPath = process.env.MYSQL_RSA_PUBLIC_KEY_FILE;
  const adapter = new PrismaMariaDb({
    host,
    port: Number(url.port || "3306"),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    connectionLimit: 5,
    // MySQL 8 uses caching_sha2_password; a cold auth cache needs RSA or verified TLS.
    // Automatic key retrieval is allowed only for loopback connections.
    allowPublicKeyRetrieval: local && !rsaPath && !caPath,
    ...(rsaPath ? { cachingRsaPublicKey: rsaPath } : {}),
    ...(caPath ? { ssl: { ca: readFileSync(caPath, "utf8"), rejectUnauthorized: true } } : {}),
  });
  return new PrismaClient({ adapter });
}

const globalDb = globalThis as typeof globalThis & { gksnPrisma?: PrismaClient };
export const db = globalDb.gksnPrisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalDb.gksnPrisma = db;
