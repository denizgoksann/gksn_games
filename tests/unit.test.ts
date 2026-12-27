import { test } from "node:test";
import assert from "node:assert/strict";
import { canAccessProject, canManageProject, canManageTask, canChangeTaskStatus, canManageContent } from "../src/lib/policy";
import { hashPassword, verifyPassword, validPassword } from "../src/lib/password";
import { fileType, MAX_FILE_SIZE, disposition, formatSize } from "../src/lib/files";
import { email, identifier, parse, text, InputError } from "../src/lib/input";

const admin = { id: "admin", role: "MASTER_ADMIN" } as const;
const owner = { id: "owner", role: "MEMBER" } as const;
const member = { id: "member", role: "MEMBER" } as const;
const outsider = { id: "outsider", role: "MEMBER" } as const;

test("project visibility is scoped to the owner, invited members and master admin", () => {
  assert.equal(canAccessProject(admin, "owner", []), true);
  assert.equal(canAccessProject(owner, "owner", []), true);
  assert.equal(canAccessProject(member, "owner", ["member"]), true);
  assert.equal(canAccessProject(outsider, "owner", ["member"]), false);
  assert.equal(canManageProject(member, "owner"), false);
});

test("task assignment and status changes enforce the role and actor policies", () => {
  assert.equal(canManageTask(admin, "owner", "other"), true);
  assert.equal(canManageTask(member, "owner", "member"), true);
  assert.equal(canManageTask(member, "owner", "other"), false);
  assert.equal(canChangeTaskStatus(member, "owner", "other", "member"), true);
  assert.equal(canChangeTaskStatus(outsider, "owner", "other", "member"), false);
  assert.equal(canChangeTaskStatus(owner, "owner", "other", null), true);
});

test("note and file management is limited to the author, owner and master admin", () => {
  assert.equal(canManageContent(member, "owner", "member"), true);
  assert.equal(canManageContent(member, "owner", "other"), false);
  assert.equal(canManageContent(owner, "owner", "other"), true);
  assert.equal(canManageContent(admin, "owner", "other"), true);
});

test("passwords are salted, verified and rejected if invalid", async () => {
  const password = "A-strong-test-password!";
  const first = await hashPassword(password);
  const second = await hashPassword(password);
  assert.notEqual(first, second);
  assert.notEqual(first, password);
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword("wrong-password", first), false);
  assert.equal(await verifyPassword(password, "bad-encoding"), false);
  assert.equal(validPassword("short"), false);
  await assert.rejects(() => hashPassword("short"));
});

test("file metadata sanitizes paths, whitelists extensions and downloads as attachments", () => {
  assert.deepEqual(fileType("../plan.DOCX"), { name: "plan.DOCX", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  assert.deepEqual(fileType("C:\\images\\foto.png"), { name: "foto.png", mimeType: "image/png" });
  assert.equal(fileType("malware.exe"), null);
  assert.equal(fileType("render.svg"), null);
  assert.equal(fileType("file.constructor"), null);
  assert.equal(fileType("a".repeat(256) + ".pdf"), null);
  assert.equal(MAX_FILE_SIZE, 10485760);
  assert.match(disposition("Türkçe test.docx"), /^attachment; filename="download"; filename\*=UTF-8''/);
  assert.equal(formatSize(1024), "1.0 KB");
});

test("input validation trims labels, normalizes email and rejects malformed values", () => {
  assert.equal(parse(text(20), "  Görev  "), "Görev");
  assert.equal(parse(email, " MEMBER@EXAMPLE.COM "), "member@example.com");
  assert.throws(() => parse(text(3), "abcd"), InputError);
  assert.throws(() => parse(identifier, "../task"), InputError);
});
