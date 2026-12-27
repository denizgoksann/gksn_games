import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveDatabaseUrl } from "../docker/database-url.mjs";
const base = { DB_HOST: "host.docker.internal", DB_USER: "plesk-user", DB_PASSWORD: "a:p@ss#%? $!", DB_NAME: "gksn games" };

test("Docker DB variables preserve special characters and default to port 3306", () => {
  const u = new URL(resolveDatabaseUrl(base));
  assert.equal(u.hostname, base.DB_HOST);
  assert.equal(u.port, "3306");
  assert.equal(decodeURIComponent(u.password), base.DB_PASSWORD);
  assert.equal(decodeURIComponent(u.pathname.slice(1)), base.DB_NAME);
  assert.equal(new URL(resolveDatabaseUrl({...base, DB_HOST:"::1", DB_PORT:"3307"})).hostname, "[::1]");
});
test("Docker accepts the existing database URL and rejects missing and invalid credentials", () => {
  const original = "mysql://user:pass@localhost:3307/database";
  assert.equal(resolveDatabaseUrl({DATABASE_URL:original}), original);
  assert.throws(() => resolveDatabaseUrl({...base, DB_PASSWORD:""}), /DB_PASSWORD/);
  assert.throws(() => resolveDatabaseUrl({...base, DB_HOST:"http://server"}), /DB_HOST/);
  assert.throws(() => resolveDatabaseUrl({...base, DB_PORT:"0"}), /DB_PORT/);
  assert.throws(() => resolveDatabaseUrl({DATABASE_URL:"not-a-url-sensitive-value"}), error => !error.message.includes("sensitive-value"));
  assert.throws(() => resolveDatabaseUrl({DATABASE_URL:"postgres://user:pass@localhost/db"}), /mysql/);
});
test("Docker configures strict TLS for CLI and validates certificate paths", () => {
  const ca = new URL(import.meta.url).pathname;
  const u = new URL(resolveDatabaseUrl({...base, MYSQL_TLS_CA_FILE:ca}));
  assert.equal(u.searchParams.get("sslcert"), ca);
  assert.equal(u.searchParams.get("sslaccept"), "strict");
  assert.throws(() => resolveDatabaseUrl({...base, MYSQL_TLS_CA_FILE:"/missing/ca.pem"}), /okunamıyor/);
});
