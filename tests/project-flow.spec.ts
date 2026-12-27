import JSZip from "jszip";
import * as XLSX from "@e965/xlsx";
import { test, expect } from "@playwright/test";

const adminEmail = process.env.MASTER_ADMIN_EMAIL || "admin@example.com";
const adminPass = process.env.MASTER_ADMIN_PASSWORD || "";
const temporary = "test7";
const permanent = "new8";
const suffix = Date.now().toString();
const memberEmail = `member-${suffix}@example.com`;
const outsiderEmail = `outsider-${suffix}@example.com`;
const secondAdminEmail = `admin-${suffix}@example.com`;
const projectTitle = `Test projesi ${suffix}`;

test("Master Admin, project membership, assignment, notes, files, audit and access isolation", async ({ page, browser }) => {
  test.setTimeout(150000);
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
  for (const [name, email, role] of [["Test Üyesi", memberEmail, "MEMBER"], ["Dış Kullanıcı", outsiderEmail, "MEMBER"], ["İkinci Admin", secondAdminEmail, "MASTER_ADMIN"]]) {
    await page.getByLabel("Ad soyad").fill(name);
    await page.getByLabel("E-posta").fill(email);
    await page.getByLabel("Üyelik tipi", { exact: true }).selectOption(role);
    await page.getByLabel("Geçici şifre", { exact: true }).fill(temporary);
    await page.getByRole("button", { name: "Üye oluştur" }).click();
    await expect(page.getByText(email, { exact: true })).toBeVisible();
  }
  await expect(page.locator(".member-row").filter({ hasText: secondAdminEmail }).locator(".member-badges").getByText("Master Admin", { exact: true })).toBeVisible();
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
  const month = new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()).slice(0,7);
  await page.getByLabel("Başlangıç tarihi", { exact: true }).fill(month + "-03");
  await page.getByLabel("Bitiş tarihi", { exact: true }).fill(month + "-09");
  await page.getByRole("button", { name: "Görev oluştur" }).click();
  await expect(page.getByRole("heading", { name: "İlk görev" })).toBeVisible();

  await page.getByLabel("Görev başlığı").fill("Filtre dışı görev");
  await page.getByRole("button", { name: "Görev oluştur" }).click();
  await expect(page.getByRole("heading", { name: "Filtre dışı görev" })).toBeVisible();
  await page.getByLabel("Görev ara").fill("İlk");
  await page.getByLabel("Atanan kullanıcı").selectOption({ label: "Test Üyesi" });
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expect(page.getByRole("heading", { name: "İlk görev" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Filtre dışı görev" })).toHaveCount(0);
  await page.getByRole("link", { name: "Takvim", exact: true }).click();
  await expect(page.getByRole("region", { name: "Görev takvimi" })).toBeVisible();
  await expect(page.locator(".calendar-event").filter({ hasText: "İlk görev" }).first()).toBeVisible();
  await expect(page.locator(".calendar-event").filter({ hasText: "Filtre dışı görev" })).toHaveCount(0);
  const dateTask = page.locator("article").filter({ has: page.getByRole("heading", { name: "İlk görev" }) });
  await dateTask.getByText("Görev notları ve işlemler").click();
  await dateTask.getByLabel("Bitiş tarihini değiştir").fill(month + "-12");
  await dateTask.getByRole("button", { name: "Tarihleri kaydet" }).click();
  await expect(dateTask.getByText("Görev tarihleri güncellendi.")).toBeVisible();
  await page.getByRole("link", { name: /Notlar/ }).click();
  await page.getByText("Yeni not", { exact: true }).click();
  await page.getByLabel("Not başlığı").fill("Proje notu");
  await page.getByLabel("Not içeriği").fill("Birlikte çalışıyoruz.");
  await page.getByRole("button", { name: "Not oluştur" }).click();
  await expect(page.getByRole("heading", { name: "Proje notu" })).toBeVisible();

  await page.getByRole("link", { name: /Dosyalar/ }).click();
  await page.getByLabel("Dosya seç").setInputFiles({ name: "plan.txt", mimeType: "text/plain", buffer: Buffer.from("test project file") });
  await page.getByRole("button", { name: "Yükle", exact: true }).click();
  await expect(page.locator(".file-row").filter({hasText:"plan.txt"})).toBeVisible();
  const downloadUrl = await page.getByRole("link", { name: "İndir" }).getAttribute("href");
  expect(downloadUrl).toBeTruthy();
  const download = await page.request.get(downloadUrl!);
  expect(download.status()).toBe(200);
  expect(await download.text()).toBe("test project file");
  expect(download.headers()["content-disposition"]).toContain("attachment");

  // Real format fixtures, decoded from the same protected download route.
  await openPreview(page, "plan.txt", async dialog => { await expect(dialog.getByText("test project file", { exact:true })).toBeVisible(); });
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aO9sAAAAASUVORK5CYII=", "base64");
  await uploadPreviewFile(page, "resim.png", "image/png", png);
  await openPreview(page, "resim.png", async dialog => { await expect(dialog.getByRole("img",{name:"resim.png"})).toBeVisible(); });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["İş","Durum"], ["Tasarım", "Bitti"]]), "Plan");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["İkinci sayfa"]]), "Detay");
  for (const ext of ["xlsx","xls"] as const) {
    await uploadPreviewFile(page, "tablo." + ext, ext === "xls" ? "application/vnd.ms-excel" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", XLSX.write(wb,{type:"buffer", bookType:ext}));
    await openPreview(page, "tablo." + ext, async dialog => {
      await expect(dialog.getByRole("cell", {name:"Tasarım",exact:true})).toBeVisible({timeout:20000});
      await dialog.getByRole("tab", {name:"Detay"}).click();
      await expect(dialog.getByRole("cell", {name:"İkinci sayfa", exact:true})).toBeVisible();
    });
  }
  const zip = new JSZip();
  zip.file("[Content_Types].xml", '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file("_rels/.rels", '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file("word/document.xml", '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Word test içeriği</w:t></w:r></w:p></w:body></w:document>');
  await uploadPreviewFile(page,"belge.docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document",await zip.generateAsync({type:"nodebuffer"}));
  await openPreview(page,"belge.docx",async dialog => { await expect(dialog.getByText("Word test içeriği",{exact:true})).toBeVisible({timeout:20000}); });
  await uploadPreviewFile(page,"belge.pdf","application/pdf",makePdf());
  await openPreview(page,"belge.pdf",async dialog => { await expect(dialog.locator('object[type="application/pdf"]')).toBeVisible(); });

  const member = await browser.newPage();
  await signInAndChange(member, memberEmail);
  await expect(member.getByRole("heading", { name: projectTitle })).toBeVisible();
  await member.goto(projectUrl);
  await member.getByLabel("Atanan kullanıcı").selectOption("mine");
  await member.getByRole("button",{name:"Filtrele"}).click();
  await expect(member.getByRole("heading",{name:"Filtre dışı görev"})).toHaveCount(0);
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
  const admin2 = await browser.newPage();
  await signInAndChange(admin2, secondAdminEmail);
  await admin2.getByRole("link",{name:"Üye yönetimi"}).click();
  await expect(admin2.getByRole("heading",{name:"Üye yönetimi"})).toBeVisible();
  await expect(admin2.locator(".member-row").filter({hasText:secondAdminEmail}).getByText("Üyelik tipini değiştir")).toHaveCount(0);
  const row = admin2.locator(".member-row").filter({hasText:outsiderEmail});
  await row.getByText("Üyelik tipini değiştir").click();
  await row.getByLabel("Yeni üyelik tipi").selectOption("MASTER_ADMIN");
  admin2.once("dialog", d=>d.accept());
  await row.getByRole("button",{name:"Üyelik tipini kaydet"}).click();
  await expect(row.locator(".member-badges").getByText("Master Admin",{exact:true})).toBeVisible();
  await outsider.goto("/");
  await expect(outsider).toHaveURL(/\/login/);
  await admin2.close();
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
  await page.getByLabel("Yeni şifre", { exact: true }).fill(permanent);
  await page.getByLabel("Yeni şifre tekrar").fill(permanent);
  await page.getByRole("button", { name: "Şifreyi güncelle" }).click();
  await expect(page.getByRole("heading", { name: "Projeler", exact: true })).toBeVisible();
}

async function uploadPreviewFile(page: import("@playwright/test").Page, name: string, mimeType: string, buffer: Buffer) {
  await page.getByLabel("Dosya seç").setInputFiles({name,mimeType,buffer});
  await page.getByRole("button",{name:"Yükle",exact:true}).click();
  await expect(page.locator(".file-row").filter({hasText:name})).toBeVisible();
}
async function openPreview(page: import("@playwright/test").Page, name: string, check: (dialog: import("@playwright/test").Locator) => Promise<void>) {
  await page.locator(".file-row").filter({ has: page.getByText(name,{exact:true}) }).getByRole("button",{name:"Önizle"}).click();
  const dialog = page.getByRole("dialog",{name:name+" önizleme"});
  await expect(dialog).toBeVisible();
  await check(dialog);
  await dialog.getByRole("button",{name:"Önizlemeyi kapat"}).click();
  await expect(dialog).toBeHidden();
}
function makePdf() {
  const content = "BT /F1 18 Tf 50 100 Td (PDF test) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((obj,i)=>{ offsets.push(pdf.length); pdf+=`${i+1} 0 obj\n${obj}\nendobj\n`; });
  const xref = pdf.length;
  pdf += "xref\n0 6\n0000000000 65535 f \n" + offsets.slice(1).map(o=>String(o).padStart(10,"0")+" 00000 n \n").join("") + `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf,"ascii");
}
