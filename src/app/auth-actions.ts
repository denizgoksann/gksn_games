"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSession, destroySession, digest, requireUser } from "@/lib/auth";
import { verifyPassword, hashPassword } from "@/lib/password";
import { field, email, password, parse, InputError, type ActionState } from "@/lib/input";

const DUMMY = "scrypt:" + "0".repeat(32) + ":" + "0".repeat(128);

export async function login(_: ActionState, data: FormData): Promise<ActionState> {
  const rawEmail = email.safeParse(field(data, "email"));
  const pass = field(data, "password");
  if (!rawEmail.success || !pass || pass.length > 128) return { error: "E-posta veya şifre hatalı." };
  const key = digest(rawEmail.data);
  const now = new Date();
  const windowEnds = new Date(now.getTime() + 15 * 60 * 1000);
  try {
    await db.loginAttempt.updateMany({ where: { key, windowEnds: { lte: now } }, data: { failures: 0, windowEnds } });
    const attempt = await db.loginAttempt.upsert({
      where: { key }, create: { key, failures: 1, windowEnds }, update: { failures: { increment: 1 } },
    });
    if (attempt.failures > 8) return { error: "Çok fazla giriş denemesi. 15 dakika sonra tekrar deneyiniz." };
    const user = await db.user.findUnique({ where: { email: rawEmail.data } });
    const valid = await verifyPassword(pass, user?.passwordHash || DUMMY);
    if (!user || !user.active || !valid) return { error: "E-posta veya şifre hatalı." };
    await db.loginAttempt.deleteMany({ where: { key } });
    await destroySession();
    await createSession(user.id);
  } catch (error) {
    console.error("Login failed", error instanceof Error ? error.name : "unknown");
    return { error: "Giriş yapılamadı. Lütfen tekrar deneyiniz." };
  }
  redirect("/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

export async function changePassword(_: ActionState, data: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    const next = parse(password, field(data, "password"));
    if (next !== field(data, "confirm")) throw new InputError("Şifreler eşleşmiyor.");
    const record = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await verifyPassword(field(data, "current"), record.passwordHash))) throw new InputError("Mevcut şifre hatalı.");
    if (await verifyPassword(next, record.passwordHash)) throw new InputError("Yeni şifre mevcut şifreden farklı olmalıdır.");
    const passwordHash = await hashPassword(next);
    await db.$transaction([
      db.user.update({ where: { id: user.id }, data: { passwordHash, mustChangePassword: false } }),
      db.session.deleteMany({ where: { userId: user.id } }),
    ]);
    await createSession(user.id);
  } catch (error) {
    if (error instanceof InputError) return { error: error.message };
    console.error("Password change failed", error instanceof Error ? error.name : "unknown");
    return { error: "Şifre değiştirilemedi." };
  }
  redirect("/");
}
