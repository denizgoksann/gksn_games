"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { parse, field, text, email, password, identifier, InputError, type ActionState } from "@/lib/input";

export async function createMember(_: ActionState, data: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const userEmail = parse(email, field(data, "email"));
    const name = parse(text(100), field(data, "name"));
    const pass = parse(password, field(data, "password"));
    const existing = await db.user.findUnique({ where: { email: userEmail } });
    if (existing) throw new InputError("Bu e-posta zaten kullanılıyor.");
    await db.user.create({ data: { name, email: userEmail, passwordHash: await hashPassword(pass), role: "MEMBER", mustChangePassword: true } });
    revalidatePath("/admin/users");
    return { success: "Üye oluşturuldu. Geçici şifresini güvenli bir şekilde iletiniz." };
  } catch (error) {
    return { error: error instanceof InputError ? error.message : "Üye oluşturulamadı." };
  }
}
export async function setMemberActive(_: ActionState, data: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const id = parse(identifier, field(data, "userId"));
    const user = await db.user.findFirst({ where: { id, role: "MEMBER" } });
    if (!user) throw new InputError("Üye bulunamadı.");
    const active = field(data, "active") === "true";
    await db.$transaction(async tx => {
      await tx.user.update({ where: { id }, data: { active } });
      if (!active) await tx.session.deleteMany({ where: { userId: id } });
    });
    revalidatePath("/admin/users");
    return { success: active ? "Üye etkinleştirildi." : "Üye devre dışı bırakıldı." };
  } catch (error) {
    return { error: error instanceof InputError ? error.message : "Üye güncellenemedi." };
  }
}
export async function resetMemberPassword(_: ActionState, data: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const id = parse(identifier, field(data, "userId"));
    const pass = parse(password, field(data, "password"));
    const user = await db.user.findFirst({ where: { id, role: "MEMBER" } });
    if (!user) throw new InputError("Üye bulunamadı.");
    const passwordHash = await hashPassword(pass);
    await db.$transaction([
      db.user.update({ where: { id }, data: { passwordHash, mustChangePassword: true } }),
      db.session.deleteMany({ where: { userId: id } }),
    ]);
    revalidatePath("/admin/users");
    return { success: "Geçici şifre oluşturuldu. Eski oturumlar kapatıldı." };
  } catch (error) {
    return { error: error instanceof InputError ? error.message : "Şifre sıfırlanamadı." };
  }
}
