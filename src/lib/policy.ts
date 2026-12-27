export type Actor = { id: string; role: "MASTER_ADMIN" | "MEMBER" };

export function canManageProject(user: Actor, ownerId: string) {
  return user.role === "MASTER_ADMIN" || user.id === ownerId;
}

export function canAccessProject(user: Actor, ownerId: string, memberIds: string[]) {
  return canManageProject(user, ownerId) || memberIds.includes(user.id);
}

export function canManageTask(user: Actor, ownerId: string, creatorId: string) {
  return canManageProject(user, ownerId) || user.id === creatorId;
}

export function canChangeTaskStatus(user: Actor, ownerId: string, creatorId: string, assigneeId: string | null) {
  return canManageTask(user, ownerId, creatorId) || user.id === assigneeId;
}

export function canManageContent(user: Actor, ownerId: string, authorId: string) {
  return canManageProject(user, ownerId) || user.id === authorId;
}
