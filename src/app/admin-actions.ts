"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { parse, field, text, email, password, identifier, InputError, type ActionState } from "@/lib/input";

const roleSchema = z.enum(["MASTER_ADMIN", "MEMBER"]);

export async function createMember(_: ActionState, data: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const userEmail = parse(email, field(data, "email"));
    const name = parse(text(100), field(data, "name"));
    const pass = parse(password, field(data, "password"));
    const role = parse(roleSchema, field(data, "role") || "MEMBER");
    const existing = await db.user.findUnique({ where: { email: userEmail } });
    if (existing) throw new InputError("Bu e-posta zaten kullanılıyor.");
    await db.user.create({ data: { name, email: userEmail, passwordHash: await hashPassword(pass), role, mustChangePassword: true } });
    revalidatePath("/admin/users");
    return { success: "Üye oluşturuldu. Geçici şifresini güvenli bir şekilde iletiniz." };
  } catch (error) {
    return { error: error instanceof InputError ? error.message : "Üye oluşturulamadı." };
  }
}
async function guardOtherAdminUser(tx: import("@/generated/prisma/client").Prisma.TransactionClient, actorId: string, targetId: string) {
  if (actorId === targetId) throw new InputError("Kendi hesabınızı bu bölümden değiştiremezsiniz.");
  const actor = await tx.user.findUnique({ where: { id: actorId }, select: { role: true, active: true, mustChangePassword: true } });
  if (!actor || actor.role !== "MASTER_ADMIN" || !actor.active || actor.mustChangePassword) throw new InputError("Bu işlem için yetkiniz yok.");
  const target = await tx.user.findUnique({ where: { id: targetId } });
  if (!target) throw new InputError("Üye bulunamadı.");
  return target;
}
export async function setMemberRole(_: ActionState, data: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    const id = parse(identifier, field(data, "userId"));
    const role = parse(roleSchema, field(data, "role"));
    await db.$transaction(async tx => {
      const target = await guardOtherAdminUser(tx, admin.id, id);
      if (target.role === role) return;
      await tx.user.update({ where: { id }, data: { role } });
      await tx.session.deleteMany({ where: { userId: id } });
    }, { isolationLevel: "Serializable" });
    revalidatePath("/admin/users");
    return { success: "Üyelik tipi güncellendi; hesabın oturumları kapatıldı." };
  } catch (error) {
    return { error: error instanceof InputError ? error.message : "Üyelik tipi güncellenemedi." };
  }
}
export async function setMemberActive(_: ActionState, data: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    const id = parse(identifier, field(data, "userId"));
    const active = parse(z.enum(["true", "false"]), field(data, "active")) === "true";
    await db.$transaction(async tx => {
      await guardOtherAdminUser(tx, admin.id, id);
      await tx.user.update({ where: { id }, data: { active } });
      if (!active) await tx.session.deleteMany({ where: { userId: id } });
    }, { isolationLevel: "Serializable" });
    revalidatePath("/admin/users");
    return { success: active ? "Üye etkinleştirildi." : "Üye devre dışı bırakıldı." };
  } catch (error) {
    return { error: error instanceof InputError ? error.message : "Üye güncellenemedi." };
  }
}
export async function resetMemberPassword(_: ActionState, data: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    const id = parse(identifier, field(data, "userId"));
    const pass = parse(password, field(data, "password"));
    const passwordHash = await hashPassword(pass);
    await db.$transaction(async tx => {
      await guardOtherAdminUser(tx, admin.id, id);
      await tx.user.update({ where: { id }, data: { passwordHash, mustChangePassword: true } });
      await tx.session.deleteMany({ where: { userId: id } });
    }, { isolationLevel: "Serializable" });
    revalidatePath("/admin/users");
    return { success: "Geçici şifre oluşturuldu. Eski oturumlar kapatıldı." };
  } catch (error) {
    return { error: error instanceof InputError ? error.message : "Şifre sıfırlanamadı." };
  }
}
