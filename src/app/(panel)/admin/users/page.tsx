import { Users, UserPlus, ChevronDown } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { createMember, resetMemberPassword, setMemberActive, setMemberRole } from "@/app/admin-actions";
import { ActionForm, Submit } from "@/components/action-form";
import { Avatar, Empty, Field, Hidden } from "@/components/ui";
import { dateTime } from "@/lib/format";

export default async function UsersPage() {
  const admin = await requireAdmin();
  const users = await db.user.findMany({ select: { id: true, name: true, email: true, active: true, role: true, mustChangePassword: true, createdAt: true, _count: { select: { memberships: true } } }, orderBy: [{ role: "asc" }, { createdAt: "desc" }] });
  return <><div className="page-heading"><div><h1>Üye yönetimi</h1><p>Ekip hesaplarını oluşturun ve erişimlerini yönetin.</p></div><span className="pill admin-pill">Master Admin</span></div>
    <details className="card disclosure"><summary><span className="summary-title"><UserPlus size={20}/> Yeni üye ekle</span><ChevronDown size={19}/></summary>
      <ActionForm action={createMember} className="form-stack inner-form" resetOnSuccess>
        <div className="fields-grid"><Field label="Ad soyad"><input name="name" required maxLength={100} placeholder="Ad Soyad"/></Field>
          <Field label="E-posta"><input name="email" type="email" required maxLength={191} placeholder="uye@ornek.com"/></Field></div>
        <Field label="Üyelik tipi"><select name="role" defaultValue="MEMBER" required><option value="MEMBER">Normal Üye</option><option value="MASTER_ADMIN">Master Admin</option></select></Field>
        <Field label="Geçici şifre"><input name="password" type="password" autoComplete="new-password" required maxLength={128}/></Field>
        <p className="muted small">Üye ilk girişte geçici şifresini değiştirmelidir.</p>
        <div><Submit><UserPlus size={17}/> Üye oluştur</Submit></div>
      </ActionForm>
    </details>
    <div className="section-heading"><div><h2>Ekip üyeleri</h2><span className="muted">{users.filter(u => u.active).length} aktif / {users.length} toplam</span></div></div>
    <div className="card list-card">
    {!users.length ? <Empty icon={<Users size={27}/>} title="Henüz üye yok"/> : users.map(u => <div className="member-row" key={u.id}>
      <div className="member-person"><Avatar name={u.name} size="md"/><div><strong>{u.name}</strong><small>{u.email}</small><small>{dateTime(u.createdAt)} · {u._count.memberships} proje</small></div></div>
      <div className="member-badges"><span className={`pill ${u.active ? "green" : "neutral"}`}>{u.active ? "Aktif" : "Pasif"}</span><span className="pill">{u.role === "MASTER_ADMIN" ? "Master Admin" : "Normal Üye"}</span>{u.mustChangePassword && <span className="pill amber">Geçici şifre</span>}</div>
      {u.id !== admin.id ? <div className="member-actions">
        <details className="reset-password"><summary>Üyelik tipini değiştir</summary><ActionForm action={setMemberRole} className="form-stack" confirm="Bu hesabın sistem yetkileri değişecek. Devam edilsin mi?"><Hidden name="userId" value={u.id}/><Field label="Yeni üyelik tipi"><select name="role" defaultValue={u.role}><option value="MEMBER">Normal Üye</option><option value="MASTER_ADMIN">Master Admin</option></select></Field><Submit variant="secondary">Üyelik tipini kaydet</Submit></ActionForm></details>
        <ActionForm action={setMemberActive} confirm={u.active ? "Bu üyenin erişimi kapatılacak. Devam edilsin mi?" : undefined}><Hidden name="userId" value={u.id}/><Hidden name="active" value={String(!u.active)}/><Submit variant={u.active ? "secondary" : "primary"}>{u.active ? "Devre dışı bırak" : "Etkinleştir"}</Submit></ActionForm>
        <details className="reset-password"><summary>Şifre sıfırla</summary><ActionForm action={resetMemberPassword} className="form-stack" resetOnSuccess><Hidden name="userId" value={u.id}/><Field label="Yeni geçici şifre"><input name="password" type="password" autoComplete="new-password" required maxLength={128}/></Field><Submit variant="secondary">Şifreyi sıfırla</Submit></ActionForm></details>
      </div> : <span className="muted small">Siz</span>}
    </div>)}
    </div>
  </>;
}
