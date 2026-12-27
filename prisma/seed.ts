import "dotenv/config";
import { db } from "../src/lib/db";
import { hashPassword, validPassword } from "../src/lib/password";

async function main() {
  if (process.argv.includes("--if-needed")) {
    const activeMaster = await db.user.findFirst({ where: { role: "MASTER_ADMIN", active: true }, select: { id: true } });
    if (activeMaster) {
      console.log("Etkin Master Admin zaten mevcut; ilk kurulum atlandı.");
      return;
    }
  }
  const email = process.env.MASTER_ADMIN_EMAIL?.trim().toLowerCase();
  const name = process.env.MASTER_ADMIN_NAME?.trim() || "Master Admin";
  const password = process.env.MASTER_ADMIN_PASSWORD || "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !validPassword(password)) {
    throw new Error("MASTER_ADMIN_EMAIL ve boş olmayan MASTER_ADMIN_PASSWORD (en fazla 128 karakter) ortam değişkenlerinde tanımlanmalıdır.");
  }
  if (name.length > 100 || email.length > 191) throw new Error("Admin adı veya e-postası çok uzun.");
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== "MASTER_ADMIN" || !existing.active) throw new Error("Bu e-posta başka bir kullanıcıya bağlı.");
    console.log("Master Admin zaten mevcut; hesabın parolası değiştirilmedi.");
    return;
  }
  const master = await db.user.findFirst({ where: { role: "MASTER_ADMIN" } });
  if (master) throw new Error("Bir Master Admin zaten mevcut.");
  await db.user.create({ data: { name, email, passwordHash: await hashPassword(password), role: "MASTER_ADMIN", mustChangePassword: false } });
  console.log("Master Admin oluşturuldu:", email);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => db.$disconnect());
