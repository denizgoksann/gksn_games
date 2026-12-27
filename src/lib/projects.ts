import { notFound } from "next/navigation";
import type { AuthUser } from "./auth";
import { db } from "./db";

export function projectScope(user: AuthUser) {
  return user.role === "MASTER_ADMIN" ? {} : {
    OR: [{ ownerId: user.id }, { members: { some: { userId: user.id } } }],
  };
}

export async function accessibleProject(user: AuthUser, id: string) {
  return db.project.findFirst({
    where: { id, ...projectScope(user) },
    select: { id: true, title: true, ownerId: true },
  });
}

export async function requireProject(user: AuthUser, id: string) {
  const project = await accessibleProject(user, id);
  if (!project) notFound();
  return project;
}
