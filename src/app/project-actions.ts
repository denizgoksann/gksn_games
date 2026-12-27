"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireReadyUser, type AuthUser } from "@/lib/auth";
import { accessibleProject } from "@/lib/projects";
import { canManageProject, canManageTask, canChangeTaskStatus, canManageContent } from "@/lib/policy";
import { field, text, optionalText, identifier, parse, InputError, type ActionState } from "@/lib/input";
import { MAX_FILE_SIZE, fileType } from "@/lib/files";
import type { Prisma } from "@/generated/prisma/client";
import { parseTaskRange, rangeLabel } from "@/lib/task-dates";
import type { ActivityType } from "@/generated/prisma/enums";

async function log(tx: Prisma.TransactionClient, projectId: string, user: AuthUser, type: ActivityType, detail: string) {
  await tx.activity.create({ data: { projectId, actorId: user.id, type, detail } });
}
async function context(data: FormData) {
  const user = await requireReadyUser();
  const id = parse(identifier, field(data, "projectId"));
  const project = await accessibleProject(user, id);
  if (!project) throw new InputError("Proje bulunamadı veya erişim yetkiniz yok.");
  return { user, project };
}
type Context = Awaited<ReturnType<typeof context>>;
function manage(ctx: Context) {
  if (!canManageProject(ctx.user, ctx.project.ownerId)) throw new InputError("Bu işlem için proje yöneticisi olmalısınız.");
}
async function withProject(data: FormData, operation: (ctx: Context) => Promise<void>, success: string): Promise<ActionState> {
  try {
    const ctx = await context(data);
    await operation(ctx);
    revalidatePath("/");
    revalidatePath(`/projects/${ctx.project.id}`);
    return { success };
  } catch (error) {
    if (error instanceof InputError) return { error: error.message };
    // Preserve Next.js navigation exceptions from authorization checks.
    if (error && typeof error === "object" && "digest" in error) throw error;
    console.error("Project operation failed", error instanceof Error ? error.name : "unknown");
    return { error: "İşlem tamamlanamadı. Lütfen tekrar deneyiniz." };
  }
}
function taskDates(data: FormData) {
  try { return parseTaskRange(field(data, "startDate"), field(data, "endDate")); } catch (error) { throw new InputError(error instanceof Error ? error.message : "Geçersiz tarih."); }
}
async function findTask(ctx: Context, data: FormData) {
  const id = parse(identifier, field(data, "taskId"));
  const task = await db.task.findFirst({ where: { id, projectId: ctx.project.id } });
  if (!task) throw new InputError("Görev bulunamadı.");
  return task;
}
async function assigneeFor(ctx: Context, data: FormData) {
  const raw = field(data, "assigneeId");
  if (!raw) return null;
  const id = parse(identifier, raw);
  const user = await db.user.findFirst({
    where: { id, active: true, OR: [{ id: ctx.project.ownerId }, { memberships: { some: { projectId: ctx.project.id } } }] },
    select: { id: true, name: true },
  });
  if (!user) throw new InputError("Görev yalnızca aktif proje üyelerine atanabilir.");
  return user;
}

export async function createProject(_: ActionState, data: FormData): Promise<ActionState> {
  const user = await requireReadyUser();
  let id: string;
  try {
    const title = parse(text(150), field(data, "title"));
    const description = parse(optionalText(4000), field(data, "description"));
    id = await db.$transaction(async tx => {
      const project = await tx.project.create({ data: { title, description, ownerId: user.id, members: { create: { userId: user.id } } } });
      await log(tx, project.id, user, "PROJECT_CREATED", `“${title}” projesini oluşturdu.`);
      return project.id;
    });
  } catch (error) {
    if (error instanceof InputError) return { error: error.message };
    console.error("Project creation failed", error instanceof Error ? error.name : "unknown");
    return { error: "Proje oluşturulamadı." };
  }
  revalidatePath("/");
  redirect(`/projects/${id}`);
}

export async function updateProject(_: ActionState, data: FormData) {
  return withProject(data, async ctx => {
    manage(ctx);
    const title = parse(text(150), field(data, "title"));
    const description = parse(optionalText(4000), field(data, "description"));
    await db.$transaction(async tx => {
      await tx.project.update({ where: { id: ctx.project.id }, data: { title, description } });
      await log(tx, ctx.project.id, ctx.user, "PROJECT_UPDATED", `“${title}” proje bilgilerini güncelledi.`);
    });
  }, "Proje güncellendi.");
}

export async function addMember(_: ActionState, data: FormData) {
  return withProject(data, async ctx => {
    manage(ctx);
    const userId = parse(identifier, field(data, "userId"));
    const user = await db.user.findFirst({ where: { id: userId, active: true }, select: { name: true, id: true } });
    if (!user) throw new InputError("Aktif kullanıcı bulunamadı.");
    await db.$transaction(async tx => {
      const member = await tx.projectMember.findUnique({ where: { projectId_userId: { projectId: ctx.project.id, userId } } });
      if (member) throw new InputError("Kullanıcı zaten proje üyesi.");
      await tx.projectMember.create({ data: { projectId: ctx.project.id, userId } });
      await log(tx, ctx.project.id, ctx.user, "MEMBER_ADDED", `${user.name} kullanıcısını projeye ekledi.`);
    });
  }, "Üye eklendi.");
}

export async function removeMember(_: ActionState, data: FormData) {
  return withProject(data, async ctx => {
    manage(ctx);
    const userId = parse(identifier, field(data, "userId"));
    if (userId === ctx.project.ownerId) throw new InputError("Proje sahibi çıkarılamaz.");
    await db.$transaction(async tx => {
      const member = await tx.projectMember.findUnique({ where: { projectId_userId: { projectId: ctx.project.id, userId } }, include: { user: { select: { name: true } } } });
      if (!member) throw new InputError("Üye bulunamadı.");
      await tx.task.updateMany({ where: { projectId: ctx.project.id, assigneeId: userId, status: "TODO" }, data: { assigneeId: null, updatedById: ctx.user.id } });
      await tx.projectMember.delete({ where: { projectId_userId: { projectId: ctx.project.id, userId } } });
      await log(tx, ctx.project.id, ctx.user, "MEMBER_REMOVED", `${member.user.name} kullanıcısını projeden çıkardı; açık görevleri atamasız bırakıldı.`);
    });
  }, "Üye çıkarıldı.");
}

export async function createTask(_: ActionState, data: FormData) {
  return withProject(data, async ctx => {
    const title = parse(text(180), field(data, "title"));
    const description = parse(optionalText(4000), field(data, "description"));
    const assignee = await assigneeFor(ctx, data);
    const dates = taskDates(data);
    await db.$transaction(async tx => {
      await tx.task.create({ data: { title, description, ...dates, projectId: ctx.project.id, creatorId: ctx.user.id, updatedById: ctx.user.id, assigneeId: assignee?.id } });
      await log(tx, ctx.project.id, ctx.user, "TASK_CREATED", `“${title}” görevini oluşturdu.${assignee ? " Atanan: " + assignee.name : ""}`);
    });
  }, "Görev oluşturuldu.");
}

export async function updateTaskDates(_: ActionState, data: FormData) {
  return withProject(data, async ctx => {
    const task = await findTask(ctx, data);
    if (!canManageTask(ctx.user, ctx.project.ownerId, task.creatorId)) throw new InputError("Görev tarihlerini değiştirme yetkiniz yok.");
    const dates = taskDates(data);
    await db.$transaction(async tx => {
      await tx.task.update({ where: { id: task.id }, data: { ...dates, updatedById: ctx.user.id } });
      await log(tx, ctx.project.id, ctx.user, "TASK_DATES_UPDATED", `“${task.title}” görev tarihlerini güncelledi: ${rangeLabel(dates.startDate, dates.endDate)}.`);
    });
  }, "Görev tarihleri güncellendi.");
}

export async function assignTask(_: ActionState, data: FormData) {
  return withProject(data, async ctx => {
    const task = await findTask(ctx, data);
    if (!canManageTask(ctx.user, ctx.project.ownerId, task.creatorId)) throw new InputError("Görev atama yetkiniz yok.");
    const assignee = await assigneeFor(ctx, data);
    await db.$transaction(async tx => {
      await tx.task.update({ where: { id: task.id }, data: { assigneeId: assignee?.id ?? null, updatedById: ctx.user.id } });
      await log(tx, ctx.project.id, ctx.user, "TASK_ASSIGNED", `“${task.title}” görevini ${assignee ? assignee.name + " kullanıcısına atadı" : "atamasız bıraktı"}.`);
    });
  }, "Görev ataması güncellendi.");
}

export async function changeTaskStatus(_: ActionState, data: FormData) {
  return withProject(data, async ctx => {
    const task = await findTask(ctx, data);
    if (!canChangeTaskStatus(ctx.user, ctx.project.ownerId, task.creatorId, task.assigneeId)) throw new InputError("Görev durumunu değiştirme yetkiniz yok.");
    const status = parse(z.enum(["TODO", "DONE"]), field(data, "status"));
    if (task.status === status) return;
    await db.$transaction(async tx => {
      const updated = await tx.task.updateMany({ where: { id: task.id, status: task.status }, data: { status, completedAt: status === "DONE" ? new Date() : null, updatedById: ctx.user.id } });
      if (!updated.count) throw new InputError("Görev durumu değişti; sayfayı yenileyiniz.");
      await log(tx, ctx.project.id, ctx.user, status === "DONE" ? "TASK_COMPLETED" : "TASK_REOPENED", `“${task.title}” görevini ${status === "DONE" ? "tamamladı" : "yeniden açtı"}.`);
    });
  }, "Görev durumu güncellendi.");
}

export async function commentTask(_: ActionState, data: FormData) {
  return withProject(data, async ctx => {
    const task = await findTask(ctx, data);
    const body = parse(text(4000), field(data, "body"));
    await db.$transaction(async tx => {
      await tx.taskComment.create({ data: { taskId: task.id, body, authorId: ctx.user.id } });
      await log(tx, ctx.project.id, ctx.user, "TASK_COMMENTED", `“${task.title}” görevine not ekledi.`);
    });
  }, "Göreve not eklendi.");
}

export async function createNote(_: ActionState, data: FormData) {
  return withProject(data, async ctx => {
    const title = parse(text(150), field(data, "title"));
    const body = parse(text(10000), field(data, "body"));
    await db.$transaction(async tx => {
      await tx.note.create({ data: { projectId: ctx.project.id, title, body, authorId: ctx.user.id, updatedById: ctx.user.id } });
      await log(tx, ctx.project.id, ctx.user, "NOTE_CREATED", `“${title}” notunu ekledi.`);
    });
  }, "Not eklendi.");
}

export async function updateNote(_: ActionState, data: FormData) {
  return withProject(data, async ctx => {
    const id = parse(identifier, field(data, "noteId"));
    const note = await db.note.findFirst({ where: { id, projectId: ctx.project.id } });
    if (!note || !canManageContent(ctx.user, ctx.project.ownerId, note.authorId)) throw new InputError("Not bulunamadı veya yetkiniz yok.");
    const title = parse(text(150), field(data, "title"));
    const body = parse(text(10000), field(data, "body"));
    await db.$transaction(async tx => {
      await tx.note.update({ where: { id }, data: { title, body, updatedById: ctx.user.id } });
      await log(tx, ctx.project.id, ctx.user, "NOTE_UPDATED", `“${title}” notunu güncelledi.`);
    });
  }, "Not güncellendi.");
}

export async function deleteNote(_: ActionState, data: FormData) {
  return withProject(data, async ctx => {
    const id = parse(identifier, field(data, "noteId"));
    const note = await db.note.findFirst({ where: { id, projectId: ctx.project.id } });
    if (!note || !canManageContent(ctx.user, ctx.project.ownerId, note.authorId)) throw new InputError("Not bulunamadı veya yetkiniz yok.");
    await db.$transaction(async tx => {
      await tx.note.delete({ where: { id } });
      await log(tx, ctx.project.id, ctx.user, "NOTE_DELETED", `“${note.title}” notunu sildi.`);
    });
  }, "Not silindi.");
}

export async function uploadFile(_: ActionState, data: FormData) {
  return withProject(data, async ctx => {
    const file = data.get("file");
    if (!(file instanceof File) || file.size === 0) throw new InputError("Bir dosya seçiniz.");
    if (file.size > MAX_FILE_SIZE) throw new InputError("Dosya en fazla 10 MB olabilir.");
    const info = fileType(file.name);
    if (!info) throw new InputError("Desteklenmeyen dosya türü.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    await db.$transaction(async tx => {
      await tx.projectFile.create({ data: { projectId: ctx.project.id, ...info, size: file.size, data: bytes, uploaderId: ctx.user.id }, select: { id: true } });
      await log(tx, ctx.project.id, ctx.user, "FILE_UPLOADED", `“${info.name}” dosyasını yükledi.`);
    });
  }, "Dosya yüklendi.");
}

export async function deleteFile(_: ActionState, data: FormData) {
  return withProject(data, async ctx => {
    const id = parse(identifier, field(data, "fileId"));
    const file = await db.projectFile.findFirst({ where: { id, projectId: ctx.project.id }, select: { id: true, name: true, uploaderId: true } });
    if (!file || !canManageContent(ctx.user, ctx.project.ownerId, file.uploaderId)) throw new InputError("Dosya bulunamadı veya yetkiniz yok.");
    await db.$transaction(async tx => {
      await tx.projectFile.delete({ where: { id }, select: { id: true } });
      await log(tx, ctx.project.id, ctx.user, "FILE_DELETED", `“${file.name}” dosyasını sildi.`);
    });
  }, "Dosya silindi.");
}
