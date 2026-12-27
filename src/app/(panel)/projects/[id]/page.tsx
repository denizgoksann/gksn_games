import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Search, Check, ChevronDown, Circle, Clock3, Download, FileText, FolderOpen, ListTodo, MessageSquare, Plus, Settings2, StickyNote, Trash2, Upload, Users, UserRound, Activity as ActivityIcon } from "lucide-react";
import { requireReadyUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { projectScope } from "@/lib/projects";
import { canManageProject, canManageTask, canChangeTaskStatus, canManageContent } from "@/lib/policy";
import { addMember, assignTask, changeTaskStatus, commentTask, createNote, createTask, deleteFile, deleteNote, removeMember, updateNote, updateProject, updateTaskDates, uploadFile } from "@/app/project-actions";
import { ActionForm, Submit } from "@/components/action-form";
import { Avatar, Empty, Field, Hidden, Person } from "@/components/ui";
import { dateTime } from "@/lib/format";
import { acceptedExtensions, formatSize } from "@/lib/files";
import { dateKey, rangeLabel, todayKey } from "@/lib/task-dates";
import { TaskCalendar } from "@/components/task-calendar";
import { FilePreview } from "@/components/file-preview";

const tabs = [
  { id: "tasks", name: "Görevler", icon: ListTodo },
  { id: "notes", name: "Notlar", icon: StickyNote },
  { id: "files", name: "Dosyalar", icon: FolderOpen },
  { id: "members", name: "Üyeler", icon: Users },
  { id: "activity", name: "Hareketler", icon: ActivityIcon },
] as const;

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string | string[]; status?: string | string[]; assignee?: string | string[]; q?: string | string[]; view?: string | string[] }> }) {
  const user = await requireReadyUser();
  const { id } = await params;
  const query = await searchParams;
  const tab = tabs.find(t => t.id === query.tab)?.id || "tasks";
  const filter = query.status === "done" ? "done" : query.status === "todo" ? "todo" : "all";
  const keyword = typeof query.q === "string" ? query.q.trim().slice(0, 150) : "";
  const view = query.view === "calendar" ? "calendar" : "list";
  const project = await db.project.findFirst({
    where: { id, ...projectScope(user) },
    include: {
      owner: { select: { id: true, name: true, active: true } },
      members: { include: { user: { select: { id: true, name: true, active: true, email: true } } }, orderBy: { joinedAt: "asc" } },
      _count: { select: { tasks: true, notes: true, files: true, members: true, activities: true } },
    },
  });
  if (!project) notFound();
  const manager = canManageProject(user, project.ownerId);
  const doneCount = await db.task.count({ where: { projectId: id, status: "DONE" } });
  const percent = project._count.tasks ? Math.round(doneCount / project._count.tasks * 100) : 0;
  const assignable = project.members.filter(m => m.user.active).map(m => m.user);
  const candidateMembers = tab === "members" && manager ? await db.user.findMany({
    where: { active: true, memberships: { none: { projectId: id } }, id: { not: project.ownerId } },
    select: { id: true, name: true, email: true }, orderBy: { name: "asc" },
  }) : [];
  const filterMembers = tab === "tasks" ? await db.user.findMany({
    where: { OR: [{ memberships: { some: { projectId: id } } }, { tasksAssigned: { some: { projectId: id } } }] },
    select: { id: true, name: true, active: true }, orderBy: { name: "asc" },
  }) : [];
  const person = query.assignee === "mine" || query.assignee === "unassigned" ? query.assignee
    : typeof query.assignee === "string" && filterMembers.some(m => m.id === query.assignee) ? query.assignee : "all";
  const selectedAssignee = person === "mine" ? user.id : person === "unassigned" ? null : person === "all" ? undefined : person;
  const taskHref = (targetView: string) => `/projects/${id}?${new URLSearchParams({ tab: "tasks", view: targetView, status: filter, assignee: person, q: keyword }).toString()}`;
  const tasks = tab === "tasks" ? await db.task.findMany({
    where: { projectId: id, ...(filter !== "all" ? { status: filter === "done" ? "DONE" : "TODO" } : {}), ...(selectedAssignee !== undefined ? { assigneeId: selectedAssignee } : {}), ...(keyword ? { OR: [{ title: { contains: keyword } }, { description: { contains: keyword } }] } : {}) },
    include: { creator: { select: { name: true } }, assignee: { select: { id: true, name: true, active: true } }, updatedBy: { select: { name: true } },
      comments: { include: { author: { select: { name: true } } }, orderBy: { createdAt: "asc" } } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  }) : [];
  const notes = tab === "notes" ? await db.note.findMany({
    where: { projectId: id }, include: { author: { select: { name: true } }, updatedBy: { select: { name: true } } }, orderBy: { updatedAt: "desc" },
  }) : [];
  const files = tab === "files" ? await db.projectFile.findMany({
    where: { projectId: id }, select: { id: true, name: true, size: true, uploaderId: true, uploader: { select: { name: true } }, createdAt: true }, orderBy: { createdAt: "desc" },
  }) : [];
  const activities = tab === "activity" ? await db.activity.findMany({
    where: { projectId: id }, include: { actor: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 100,
  }) : [];
  const counts = { tasks: project._count.tasks, notes: project._count.notes, files: project._count.files, members: project._count.members, activity: project._count.activities };

  return <>
    <Link href="/" className="back-link"><ArrowLeft size={17}/> Tüm projeler</Link>
    <div className="project-hero card">
      <div className="hero-title"><div className="project-icon tone-0 large"><FolderOpen size={28}/></div><div><h1>{project.title}</h1><p>{project.description || "Proje açıklaması eklenmemiş."}</p><Person name={project.owner.name} date={project.createdAt}/></div></div>
      <div className="hero-progress"><div className="progress-label"><span>Proje ilerlemesi</span><strong>%{percent}</strong></div><div className="progress"><span style={{ width: `${percent}%` }}/></div><span className="muted small">{doneCount} / {project._count.tasks} görev tamamlandı</span></div>
    </div>
    {manager && <details className="card disclosure compact"><summary><span className="summary-title"><Settings2 size={17}/> Proje ayarları</span><ChevronDown size={17}/></summary>
      <ActionForm action={updateProject} className="form-stack inner-form"><Hidden name="projectId" value={id}/><Field label="Proje adı"><input name="title" defaultValue={project.title} maxLength={150} required/></Field><Field label="Açıklama"><textarea name="description" defaultValue={project.description} maxLength={4000} rows={3}/></Field><div><Submit>Kaydet</Submit></div></ActionForm>
    </details>}
    <nav className="tabs" aria-label="Proje bölümleri">{tabs.map(({ id: key, name, icon: Icon }) => <Link key={key} href={`/projects/${id}?tab=${key}`} className={tab === key ? "tab active" : "tab"} aria-current={tab === key ? "page" : undefined}><Icon size={18}/><span>{name}</span><span className="tab-count">{counts[key]}</span></Link>)}</nav>
    {tab === "tasks" && <>
      <details className="card disclosure"><summary><span className="summary-title"><Plus size={20}/> Yeni görev</span><ChevronDown size={19}/></summary>
        <ActionForm action={createTask} className="form-stack inner-form" resetOnSuccess><Hidden name="projectId" value={id}/>
          <Field label="Görev başlığı"><input name="title" required maxLength={180} placeholder="Yapılacak işi yazın"/></Field>
          <Field label="Açıklama"><textarea name="description" maxLength={4000} rows={3} placeholder="Görev detayları"/></Field>
          <Field label="Atanan kişi"><select name="assigneeId"><option value="">Atamasız</option>{assignable.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
          <div className="fields-grid"><Field label="Başlangıç tarihi"><input name="startDate" type="date"/></Field><Field label="Bitiş tarihi"><input name="endDate" type="date"/></Field></div>
          <div><Submit><Plus size={17}/> Görev oluştur</Submit></div>
        </ActionForm>
      </details>
      <div className="section-heading"><h2>Görev listesi</h2><div className="filter view-switch" aria-label="Görev görünümü"><Link href={taskHref("list")} className={view === "list" ? "selected" : ""} aria-current={view === "list" ? "page" : undefined}><ListTodo size={16}/> Liste</Link><Link href={taskHref("calendar")} className={view === "calendar" ? "selected" : ""} aria-current={view === "calendar" ? "page" : undefined}><CalendarDays size={16}/> Takvim</Link></div></div>
      <form key={`${keyword}-${filter}-${person}-${view}`} className="card task-filters" action={`/projects/${id}`} method="get">
        <Hidden name="tab" value="tasks"/><Hidden name="view" value={view}/>
        <Field label="Görev ara"><div className="search-field"><Search size={18}/><input name="q" type="search" defaultValue={keyword} maxLength={150} placeholder="Başlık veya açıklama ara..."/></div></Field>
        <Field label="Atanan kullanıcı"><select name="assignee" defaultValue={person}><option value="all">Tüm kullanıcılar</option><option value="mine">Sadece kendi görevlerim</option><option value="unassigned">Atamasız görevler</option>{filterMembers.map(m => <option value={m.id} key={m.id}>{m.name}{!m.active ? " (pasif)" : ""}</option>)}</select></Field>
        <Field label="Durum"><select name="status" defaultValue={filter}><option value="all">Tümü</option><option value="todo">Yapılmadı</option><option value="done">Yapıldı</option></select></Field>
        <div className="filter-actions"><button type="submit" className="button primary"><Search size={16}/> Filtrele</button>{(filter !== "all" || person !== "all" || keyword) && <Link className="button secondary" href={`/projects/${id}?tab=tasks&view=${view}`}>Temizle</Link>}</div>
      </form>
      {view === "calendar" && <TaskCalendar initialToday={todayKey()} tasks={tasks.map(t => ({ id: t.id, title: t.title, start: dateKey(t.startDate), end: dateKey(t.endDate), status: t.status, assignee: t.assignee?.name ?? null }))}/>}
      <span className="muted small">{tasks.length} görev gösteriliyor</span>
      {!tasks.length ? <div className="card"><Empty icon={<ListTodo size={29}/>} title={filter === "all" && person === "all" && !keyword ? "Henüz görev yok" : "Filtreye uygun görev yok"}/></div> :
        <div className="task-list">{tasks.map(task => <article className={`card task-card ${task.status === "DONE" ? "completed" : ""}`} key={task.id} id={`task-${task.id}`}>
          <div className="task-heading">
            <div className={`task-status-icon ${task.status === "DONE" ? "done" : ""}`}>{task.status === "DONE" ? <Check size={20}/> : <Circle size={19}/>}</div>
            <div className="task-main"><h3>{task.title}</h3>{task.description && <p className="prewrap">{task.description}</p>}<div className="task-meta"><span className={`pill ${task.status === "DONE" ? "green" : "amber"}`}>{task.status === "DONE" ? "Yapıldı" : "Yapılmadı"}</span><span><UserRound size={14}/> {task.assignee?.name ?? "Atamasız"}{task.assignee && !task.assignee.active ? " (pasif)" : ""}</span><span><MessageSquare size={14}/> {task.comments.length} not</span><span><CalendarDays size={14}/> {rangeLabel(task.startDate, task.endDate)}</span></div></div>
            {canChangeTaskStatus(user, project.ownerId, task.creatorId, task.assigneeId) && <ActionForm action={changeTaskStatus} className="status-form"><Hidden name="projectId" value={id}/><Hidden name="taskId" value={task.id}/><Hidden name="status" value={task.status === "DONE" ? "TODO" : "DONE"}/><Submit variant={task.status === "DONE" ? "secondary" : "primary"}>{task.status === "DONE" ? "Yeniden aç" : <><Check size={16}/> Yapıldı</>}</Submit></ActionForm>}
          </div>
          <div className="task-audit"><span>Oluşturan: <Person name={task.creator.name} date={task.createdAt}/></span><span>Son işlem: <Person name={task.updatedBy.name} date={task.updatedAt}/></span>{task.completedAt && <span> Tamamlanma: {dateTime(task.completedAt)}</span>}</div>
          <details className="task-details"><summary><span><MessageSquare size={17}/> Görev notları ve işlemler</span><ChevronDown size={17}/></summary>
            {canManageTask(user, project.ownerId, task.creatorId) && <ActionForm action={assignTask} className="inline-form"><Hidden name="projectId" value={id}/><Hidden name="taskId" value={task.id}/><Field label="Görev atamasını değiştir"><select name="assigneeId" defaultValue={assignable.some(m => m.id === task.assigneeId) ? task.assigneeId! : ""}><option value="">Atamasız</option>{assignable.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field><Submit variant="secondary">Atamayı kaydet</Submit></ActionForm>}
            {canManageTask(user, project.ownerId, task.creatorId) && <ActionForm action={updateTaskDates} className="inline-form dates-form"><Hidden name="projectId" value={id}/><Hidden name="taskId" value={task.id}/><Field label="Başlangıç tarihini değiştir"><input name="startDate" type="date" defaultValue={dateKey(task.startDate)}/></Field><Field label="Bitiş tarihini değiştir"><input name="endDate" type="date" defaultValue={dateKey(task.endDate)}/></Field><Submit variant="secondary">Tarihleri kaydet</Submit></ActionForm>}
            <div className="comments">{task.comments.length ? task.comments.map(c => <div className="comment" key={c.id}><Avatar name={c.author.name}/><div><Person name={c.author.name} date={c.createdAt}/><p className="prewrap">{c.body}</p></div></div>) : <p className="muted small">Henüz görev notu yok.</p>}</div>
            <ActionForm action={commentTask} className="form-stack" resetOnSuccess><Hidden name="projectId" value={id}/><Hidden name="taskId" value={task.id}/><Field label="Göreve not ekle"><textarea name="body" rows={2} required maxLength={4000} placeholder="Bir not yazın..."/></Field><div><Submit variant="secondary"><MessageSquare size={16}/> Notu ekle</Submit></div></ActionForm>
          </details>
        </article>)}</div>}
    </>}
    {tab === "notes" && <>
      <details className="card disclosure"><summary><span className="summary-title"><Plus size={20}/> Yeni not</span><ChevronDown size={19}/></summary>
        <ActionForm action={createNote} className="form-stack inner-form" resetOnSuccess><Hidden name="projectId" value={id}/><Field label="Not başlığı"><input name="title" maxLength={150} required/></Field><Field label="Not içeriği"><textarea name="body" rows={5} required maxLength={10000}/></Field><div><Submit>Not oluştur</Submit></div></ActionForm>
      </details>
      <div className="section-heading"><h2>Proje notları</h2><span className="muted">{notes.length} not</span></div>
      {!notes.length ? <div className="card"><Empty icon={<StickyNote size={29}/>} title="Henüz proje notu yok"/></div> : <div className="notes-grid">{notes.map(note => <article className="card note-card" key={note.id}><div className="note-title"><StickyNote size={20}/><h3>{note.title}</h3></div><p className="prewrap">{note.body}</p><div className="note-author"><Person name={note.author.name} date={note.createdAt}/><small>Son güncelleme: {note.updatedBy.name} · {dateTime(note.updatedAt)}</small></div>
        {canManageContent(user, project.ownerId, note.authorId) && <details className="task-details"><summary><span>Not işlemleri</span><ChevronDown size={17}/></summary>
          <ActionForm action={updateNote} className="form-stack"><Hidden name="projectId" value={id}/><Hidden name="noteId" value={note.id}/><Field label="Başlık"><input name="title" defaultValue={note.title} required maxLength={150}/></Field><Field label="İçerik"><textarea name="body" defaultValue={note.body} required maxLength={10000} rows={4}/></Field><div><Submit variant="secondary">Notu güncelle</Submit></div></ActionForm>
          <ActionForm action={deleteNote} confirm="Bu not kalıcı olarak silinsin mi?"><Hidden name="projectId" value={id}/><Hidden name="noteId" value={note.id}/><Submit variant="danger"><Trash2 size={15}/> Notu sil</Submit></ActionForm>
        </details>}
      </article>)}</div>}
    </>}
    {tab === "files" && <>
      <div className="card upload-card"><div className="upload-icon"><Upload size={25}/></div><div><h2>Dosya yükle</h2><p className="muted">Resim, PDF, Word, Excel, PowerPoint, metin ve ZIP — en fazla 10 MB.</p></div>
        <ActionForm action={uploadFile} className="upload-form" resetOnSuccess><Hidden name="projectId" value={id}/><label className="sr-only" htmlFor="file">Dosya seç</label><input id="file" name="file" type="file" accept={acceptedExtensions} required/><Submit><Upload size={16}/> Yükle</Submit></ActionForm>
      </div>
      <div className="section-heading"><h2>Proje dosyaları</h2><span className="muted">{files.length} dosya</span></div>
      <div className="card list-card">{!files.length ? <Empty icon={<FolderOpen size={29}/>} title="Henüz dosya yok"/> : files.map(f => <div className="file-row" key={f.id}><span className="stat-icon violet"><FileText size={23}/></span><div className="file-info"><strong>{f.name}</strong><small>{formatSize(f.size)} · <Person name={f.uploader.name} date={f.createdAt}/></small></div><FilePreview id={f.id} name={f.name}/><a className="button secondary" href={`/api/files/${f.id}`} download><Download size={17}/> İndir</a>{canManageContent(user, project.ownerId, f.uploaderId) && <ActionForm action={deleteFile} confirm="Bu dosya kalıcı olarak silinsin mi?"><Hidden name="projectId" value={id}/><Hidden name="fileId" value={f.id}/><Submit variant="danger"><Trash2 size={17}/> Sil</Submit></ActionForm>}</div>)}</div>
    </>}
    {tab === "members" && <>
      {manager && <div className="card form-card"><h2>Projeye üye ekle</h2>{candidateMembers.length ? <ActionForm action={addMember} className="inline-form" resetOnSuccess><Hidden name="projectId" value={id}/><Field label="Kullanıcı"><select name="userId" required defaultValue=""><option value="" disabled>Üye seçin</option>{candidateMembers.map(m => <option key={m.id} value={m.id}>{m.name} ({m.email})</option>)}</select></Field><Submit><Plus size={17}/> Üye ekle</Submit></ActionForm> : <p className="muted">Eklenebilecek başka aktif üye bulunmuyor.{user.role === "MASTER_ADMIN" && <> <Link href="/admin/users">Yeni üye oluşturun.</Link></>}</p>}</div>}
      <div className="section-heading"><h2>Proje ekibi</h2><span className="muted">{project.members.length} üye</span></div>
      <div className="card list-card">{project.members.map(m => <div className="member-row" key={m.userId}><div className="member-person"><Avatar name={m.user.name} size="md"/><div><strong>{m.user.name}</strong><small>{m.user.email}</small><small>Katılım: {dateTime(m.joinedAt)}</small></div></div><div className="member-badges"><span className="pill">{m.userId === project.ownerId ? "Proje sahibi" : "Proje üyesi"}</span>{!m.user.active && <span className="pill neutral">Pasif</span>}</div>
        {manager && m.userId !== project.ownerId && <ActionForm action={removeMember} confirm="Üye proje erişimini kaybedecek; açık görevleri atamasız kalacak. Devam edilsin mi?"><Hidden name="projectId" value={id}/><Hidden name="userId" value={m.userId}/><Submit variant="danger">Projeden çıkar</Submit></ActionForm>}
      </div>)}</div>
    </>}
    {tab === "activity" && <>
      <div className="section-heading"><h2>Proje hareketleri</h2><span className="muted">Son {activities.length} işlem</span></div>
      <div className="card list-card activity-list">{!activities.length ? <Empty icon={<Clock3 size={28}/>} title="Henüz işlem yok"/> : activities.map(a => <div className="activity-row" key={a.id}><Avatar name={a.actor.name} size="md"/><div><p><strong>{a.actor.name}</strong> {a.detail}</p><small>{dateTime(a.createdAt)}</small></div></div>)}</div>
    </>}
  </>;
}
