import { accessSync, constants } from "node:fs";
import { isIP } from "node:net";
import { pathToFileURL } from "node:url";

function required(env, key) {
  const value = env[key];
  if (typeof value !== "string" || !value.length) throw new Error(key + " ortam değişkeni zorunludur.");
  return value;
}

function hostLiteral(host) {
  const raw = host.replace(/^\[|\]$/g, "");
  if (isIP(raw) === 6) return "[" + raw + "]";
  if (isIP(raw) === 4 || /^[a-zA-Z0-9](?:[a-zA-Z0-9_.-]*[a-zA-Z0-9])?$/.test(raw)) return raw;
  throw new Error("DB_HOST geçerli bir alan adı veya IP adresi olmalıdır.");
}

function portNumber(value) {
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 65535) {
    throw new Error("DB_PORT 1–65535 arasında olmalıdır.");
  }
  return Number(value);
}

function readableFile(path, label) {
  try { accessSync(path, constants.R_OK); }
  catch { throw new Error(label + " container içinde okunamıyor."); }
}

// Never include the actual connection string or password in an error message.
export function resolveDatabaseUrl(env = process.env) {
  let url;
  if (env.DATABASE_URL) {
    try {
      url = new URL(env.DATABASE_URL);
      if (url.protocol !== "mysql:" || !url.hostname || !url.username ||
          !url.password || url.pathname.length < 2 || url.hash ||
          decodeURIComponent(url.pathname.slice(1)).includes("/")) throw new Error();
      for (const value of [url.username, url.password, url.pathname]) decodeURIComponent(value);
    } catch {
      throw new Error("DATABASE_URL geçerli bir mysql:// bağlantı adresi olmalıdır (özel karakterleri URL-encode edin).");
    }
  } else {
    const host = hostLiteral(required(env, "DB_HOST"));
    const port = portNumber(env.DB_PORT || "3306");
    const user = encodeURIComponent(required(env, "DB_USER"));
    const password = encodeURIComponent(required(env, "DB_PASSWORD"));
    const database = required(env, "DB_NAME");
    if (database.includes("/")) throw new Error("DB_NAME geçersiz.");
    url = new URL("mysql://" + user + ":" + password + "@" + host + ":" + port + "/" + encodeURIComponent(database));
  }
  const ca = env.MYSQL_TLS_CA_FILE || url.searchParams.get("sslcert");
  if (ca) {
    readableFile(ca, "MYSQL_TLS_CA_FILE / sslcert");
    url.searchParams.set("sslcert", ca);
    url.searchParams.set("sslaccept", "strict");
  }
  if (env.MYSQL_RSA_PUBLIC_KEY_FILE) readableFile(env.MYSQL_RSA_PUBLIC_KEY_FILE, "MYSQL_RSA_PUBLIC_KEY_FILE");
  return url.toString();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { process.stdout.write(resolveDatabaseUrl()); }
  catch (error) {
    console.error(error instanceof Error ? error.message : "Veritabanı bağlantısı yapılandırılamadı.");
    process.exitCode = 1;
  }
}
