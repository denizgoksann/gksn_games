import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";

export const COOKIE_NAME = "gksn_session";
export const userSelect = { id: true, name: true, email: true, role: true, active: true, mustChangePassword: true } as const;
const sessionTTL = 7 * 24 * 60 * 60 * 1000;
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + sessionTTL);
  await db.session.create({ data: { tokenHash: digest(token), userId, expiresAt } });
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true, secure: process.env.SECURE_COOKIES === "true" || (process.env.NODE_ENV === "production" && process.env.SECURE_COOKIES !== "false"),
    sameSite: "lax", path: "/", expires: expiresAt,
  });
}

export const getUser = cache(async () => {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: digest(token) },
    select: { expiresAt: true, user: { select: userSelect } },
  });
  return session && session.expiresAt > new Date() && session.user.active ? session.user : null;
});

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: digest(token) } });
  jar.delete(COOKIE_NAME);
}

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireReadyUser() {
  const user = await requireUser();
  if (user.mustChangePassword) redirect("/account");
  return user;
}

export async function requireAdmin() {
  const user = await requireReadyUser();
  if (user.role !== "MASTER_ADMIN") redirect("/");
  return user;
}

export type AuthUser = NonNullable<Awaited<ReturnType<typeof getUser>>>;
