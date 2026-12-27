import Link from "next/link";
import { ArrowUpRight, CheckCircle2, FolderKanban, ListTodo, Plus, CalendarDays, ChevronDown } from "lucide-react";
import { requireReadyUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { projectScope } from "@/lib/projects";
import { createProject } from "@/app/project-actions";
import { ActionForm, Submit } from "@/components/action-form";
import { Empty, Field, Person } from "@/components/ui";
import { dateTime } from "@/lib/format";

export default async function Dashboard() {
  const user = await requireReadyUser();
  const scope = projectScope(user);
  const [projects, total, done, mine] = await Promise.all([
    db.project.findMany({
      where: scope,
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, description: true, createdAt: true, owner: { select: { name: true } }, _count: { select: { tasks: true, members: true, notes: true, files: true } }, tasks: { where: { status: "DONE" }, select: { id: true } } },
    }),
    db.task.count({ where: { project: scope } }),
    db.task.count({ where: { project: scope, status: "DONE" } }),
    db.task.count({ where: { project: scope, assigneeId: user.id, status: "TODO" } }),
  ]);
  const stats = [
    { name: "Projeler", value: projects.length, icon: FolderKanban, color: "violet" },
    { name: "Açık görevler", value: total - done, icon: ListTodo, color: "amber" },
    { name: "Tamamlanan", value: done, icon: CheckCircle2, color: "green" },
    { name: "Bana atanan açık görevler", value: mine, icon: CalendarDays, color: "blue" },
  ];
  return <>
    <div className="page-heading"><div><h1>Projeler</h1><p>Ekibinizin çalışma alanlarını ve ilerlemesini takip edin.</p></div></div>
    <div className="stats">{stats.map(({ name, value, icon: Icon, color }) =>
      <div className="stat card" key={name}><div className={`stat-icon ${color}`}><Icon size={21}/></div><div><span>{name}</span><strong>{value}</strong></div></div>)}</div>
    <div className="section-heading"><div><h2>Tüm projeler</h2><span className="muted">{projects.length} proje</span></div></div>
    <details className="card disclosure new-project">
      <summary className="new-project-summary"><span className="button primary"><Plus size={18}/> Yeni proje</span><ChevronDown size={18}/></summary>
      <ActionForm action={createProject} className="form-stack inner-form">
        <Field label="Proje adı"><input name="title" required maxLength={150} placeholder="Örn. Yeni oyun prototipi"/></Field>
        <Field label="Proje açıklaması"><textarea name="description" rows={3} maxLength={4000} placeholder="Projenin amacı ve kapsamı"/></Field>
        <div><Submit>Proje oluştur <ArrowUpRight size={16}/></Submit></div>
      </ActionForm>
    </details>
    {projects.length === 0 ? <div className="card"><Empty icon={<FolderKanban size={28}/>} title="Henüz proje yok" description="İlk projenizi oluşturarak görevleri ve notları düzenlemeye başlayın."/></div> :
      <div className="project-grid">{projects.map((p, i) => {
        const percent = p._count.tasks ? Math.round(p.tasks.length / p._count.tasks * 100) : 0;
        return <Link href={`/projects/${p.id}`} className="project-card card" key={p.id}>
          <div className="project-card-top"><span className={`project-icon tone-${i % 4}`}><FolderKanban size={24}/></span><ArrowUpRight size={20} className="muted"/></div>
          <h2>{p.title}</h2><p className="project-description">{p.description || "Proje açıklaması eklenmemiş."}</p>
          <div className="progress-label"><span>{p.tasks.length}/{p._count.tasks} görev tamamlandı</span><strong>%{percent}</strong></div><div className="progress"><span style={{ width: `${percent}%` }}/></div>
          <div className="project-footer"><Person name={p.owner.name}/><span>{p._count.members} üye · {p._count.files} dosya</span></div>
          <small className="muted">Oluşturuldu: {dateTime(p.createdAt)}</small>
        </Link>;
      })}</div>}
  </>;
}
