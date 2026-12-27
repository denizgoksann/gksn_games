import { test, expect } from "@playwright/test";

const adminEmail = process.env.MASTER_ADMIN_EMAIL || "admin@example.com";
const adminPass = process.env.MASTER_ADMIN_PASSWORD || "";
const temporary = "Temp-test-password-123!";
const permanent = "New-test-password-456!";
const suffix = Date.now().toString();
const memberEmail = `member-${suffix}@example.com`;
const outsiderEmail = `outsider-${suffix}@example.com`;
const projectTitle = `Test projesi ${suffix}`;

test("Master Admin, project membership, assignment, notes, files, audit and access isolation", async ({ page, browser }) => {
  test.skip(!adminPass, "Configure a seeded master admin and an isolated test database.");
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("E-posta").fill(adminEmail);
  await page.getByLabel("Şifre", { exact: true }).fill(adminPass);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page.getByRole("heading", { name: "Projeler", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Üye yönetimi" }).click();
  await page.getByText("Yeni üye ekle", { exact: true }).click();
  for (const [name, email] of [["Test Üyesi", memberEmail], ["Dış Kullanıcı", outsiderEmail]]) {
    await page.getByLabel("Ad soyad").fill(name);
    await page.getByLabel("E-posta").fill(email);
    await page.getByLabel("Geçici şifre (en az 12 karakter)").fill(temporary);
    await page.getByRole("button", { name: "Üye oluştur" }).click();
    await expect(page.getByText(email, { exact: true })).toBeVisible();
  }
  await page.getByRole("link", { name: "Projeler", exact: true }).click();
  await page.getByText("Yeni proje", { exact: true }).click();
  await page.getByLabel("Proje adı").fill(projectTitle);
  await page.getByLabel("Proje açıklaması").fill("Otomatik test açıklaması");
  await page.getByRole("button", { name: "Proje oluştur" }).click();
  await expect(page.getByRole("heading", { name: projectTitle })).toBeVisible();
  const projectUrl = page.url();

  await page.getByRole("link", { name: /Üyeler/ }).click();
  await page.getByLabel("Kullanıcı").selectOption({ label: `Test Üyesi (${memberEmail})` });
  await page.getByRole("button", { name: "Üye ekle" }).click();
  await expect(page.getByText(memberEmail, { exact: true })).toBeVisible();

  await page.getByRole("link", { name: /Görevler/ }).click();
  await page.getByText("Yeni görev", { exact: true }).click();
  await page.getByLabel("Görev başlığı").fill("İlk görev");
  await page.getByLabel("Açıklama", { exact: true }).filter({ visible: true }).fill("Test görevi");
  await page.getByLabel("Atanan kişi").selectOption({ label: "Test Üyesi" });
  await page.getByRole("button", { name: "Görev oluştur" }).click();
  await expect(page.getByRole("heading", { name: "İlk görev" })).toBeVisible();

  await page.getByRole("link", { name: /Notlar/ }).click();
  await page.getByText("Yeni not", { exact: true }).click();
  await page.getByLabel("Not başlığı").fill("Proje notu");
  await page.getByLabel("Not içeriği").fill("Birlikte çalışıyoruz.");
  await page.getByRole("button", { name: "Not oluştur" }).click();
  await expect(page.getByRole("heading", { name: "Proje notu" })).toBeVisible();

  await page.getByRole("link", { name: /Dosyalar/ }).click();
  await page.getByLabel("Dosya seç").setInputFiles({ name: "plan.txt", mimeType: "text/plain", buffer: Buffer.from("test project file") });
  await page.getByRole("button", { name: "Yükle", exact: true }).click();
  await expect(page.getByText("plan.txt")).toBeVisible();
  const downloadUrl = await page.getByRole("link", { name: "İndir" }).getAttribute("href");
  expect(downloadUrl).toBeTruthy();
  const download = await page.request.get(downloadUrl!);
  expect(download.status()).toBe(200);
  expect(await download.text()).toBe("test project file");
  expect(download.headers()["content-disposition"]).toContain("attachment");

  const member = await browser.newPage();
  await signInAndChange(member, memberEmail);
  await expect(member.getByRole("heading", { name: projectTitle })).toBeVisible();
  await member.goto(projectUrl);
  const task = member.locator("article").filter({ has: member.getByRole("heading", { name: "İlk görev" }) });
  await expect(task.getByText("Test Üyesi", { exact: true }).first()).toBeVisible();
  await task.getByRole("button", { name: "Yapıldı", exact: true }).click();
  await expect(task.getByRole("button", { name: "Yeniden aç" })).toBeVisible();
  await task.getByText("Görev notları ve işlemler").click();
  await task.getByLabel("Göreve not ekle").fill("Görev tamamlandı.");
  await task.getByRole("button", { name: "Notu ekle" }).click();
  await expect(task.getByText("Görev tamamlandı.", { exact: true })).toBeVisible();
  await member.getByRole("link", { name: /Hareketler/ }).click();
  await expect(member.getByText("“İlk görev” görevini tamamladı.", { exact: false })).toBeVisible();
  await member.goto("/admin/users");
  await expect(member).toHaveURL(/\/$/);

  const outsider = await browser.newPage();
  await signInAndChange(outsider, outsiderEmail);
  await expect(outsider.getByRole("heading", { name: projectTitle })).toHaveCount(0);
  await outsider.goto(projectUrl);
  await expect(outsider.getByRole("heading", { name: "Sayfa bulunamadı" })).toBeVisible();
  expect((await outsider.request.get(downloadUrl!)).status()).toBe(404);
  const anonymous = await browser.newContext();
  expect((await anonymous.request.get(downloadUrl!)).status()).toBe(401);
  await anonymous.close();
  expect(errors).toEqual([]);
  await member.close();
  await outsider.close();
});

async function signInAndChange(page: import("@playwright/test").Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre", { exact: true }).fill(temporary);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page).toHaveURL(/\/account/);
  await page.getByLabel("Mevcut şifre").fill(temporary);
  await page.getByLabel("Yeni şifre (en az 12 karakter)").fill(permanent);
  await page.getByLabel("Yeni şifre tekrar").fill(permanent);
  await page.getByRole("button", { name: "Şifreyi güncelle" }).click();
  await expect(page.getByRole("heading", { name: "Projeler", exact: true })).toBeVisible();
}
