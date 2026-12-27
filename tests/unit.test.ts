import { test } from "node:test";
import assert from "node:assert/strict";
import { canAccessProject, canManageProject, canManageTask, canChangeTaskStatus, canManageContent } from "../src/lib/policy";
import { hashPassword, verifyPassword, validPassword } from "../src/lib/password";
import { fileType, MAX_FILE_SIZE, disposition, formatSize } from "../src/lib/files";
import { parseDate, parseTaskRange, dateKey, weekSpans, type CalendarTask } from "../src/lib/task-dates";
import { previewKind, previewMime, guardOfficeZip } from "../src/lib/preview-types";
import { email, identifier, parse, text, password, InputError } from "../src/lib/input";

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
  assert.equal(validPassword("short"), true);
  assert.equal(await verifyPassword("x", await hashPassword("x")), true);
  assert.equal(validPassword(""), false);
  assert.equal(validPassword("x".repeat(129)), false);
  await assert.rejects(() => hashPassword(""));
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

test("date ranges preserve date-only values and reject invalid or reversed dates", () => {
  assert.equal(dateKey(parseDate("2026-12-31")), "2026-12-31");
  assert.equal(parseDate(""), null);
  assert.throws(() => parseDate("2026-02-29"));
  assert.throws(() => parseTaskRange("2027-01-03", "2027-01-02"));
  const range = parseTaskRange("", "2027-01-02");
  assert.equal(range.startDate, null);
  assert.equal(dateKey(range.endDate), "2027-01-02");
});

test("calendar spans include start and end dates and avoid overlap in weekly lanes", () => {
  const tasks: CalendarTask[] = [
    { id:"a", title:"A", start:"2026-12-27", end:"2027-01-05", status:"TODO", assignee:null },
    { id:"b", title:"B", start:"2026-12-31", end:"2027-01-01", status:"DONE", assignee:null },
    { id:"c", title:"C", start:"", end:"2027-01-03", status:"TODO", assignee:null },
    { id:"d", title:"Undated", start:"", end:"", status:"TODO", assignee:null }
  ];
  const spans = weekSpans(["2026-12-28","2026-12-29","2026-12-30","2026-12-31","2027-01-01","2027-01-02","2027-01-03"], tasks);
  assert.deepEqual(spans.map(s => [s.task.id,s.first,s.last,s.lane]), [["a",0,6,0],["b",3,4,1],["c",6,6,1]]);
  assert.equal(spans[0].continuesBefore,true);
  assert.equal(spans[0].continuesAfter,true);
});
test("preview routing does not trust an arbitrary image or PDF file extension", () => {
  assert.equal(previewKind("PLAN.XLS"),"spreadsheet");
  assert.equal(previewKind("plan.doc"),"doc");
  assert.equal(previewKind("archive.zip"),"unsupported");
  assert.equal(previewMime("malicious.png",new TextEncoder().encode("<html>")),null);
  assert.equal(previewMime("photo.png",new Uint8Array([137,80,78,71,13,10,26,10])),"image/png");
  assert.equal(previewMime("sample.pdf",new TextEncoder().encode("%PDF-1.4")),"application/pdf");
  assert.throws(() => guardOfficeZip(new ArrayBuffer(0)));
  assert.equal(parse(password,"x"),"x");
  assert.throws(() => parse(password,""),InputError);
});
