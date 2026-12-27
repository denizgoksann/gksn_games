import { KeyRound } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { changePassword } from "@/app/auth-actions";
import { Avatar, Field } from "@/components/ui";
import { ActionForm, Submit } from "@/components/action-form";

export default async function Account() {
  const user = await requireUser();
  return <><div className="page-heading"><div><h1>Hesabım</h1><p>Hesap bilgilerinizi ve şifrenizi yönetin.</p></div></div>
    <div className="card account-card"><div className="account-profile"><Avatar name={user.name} size="lg"/><div><h2>{user.name}</h2><p className="muted">{user.email}</p><span className="pill">{user.role === "MASTER_ADMIN" ? "Master Admin" : "Ekip üyesi"}</span></div></div></div>
    <div className="card account-card"><h2><KeyRound size={20}/> Şifre değiştir</h2>
      {user.mustChangePassword && <p className="feedback error" role="alert">Devam etmeden önce geçici şifrenizi değiştirmeniz gerekiyor.</p>}
      <ActionForm action={changePassword} className="form-stack">
        <Field label="Mevcut şifre"><input type="password" name="current" autoComplete="current-password" required maxLength={128}/></Field>
        <Field label="Yeni şifre (en az 12 karakter)"><input type="password" name="password" autoComplete="new-password" required minLength={12} maxLength={128}/></Field>
        <Field label="Yeni şifre tekrar"><input type="password" name="confirm" autoComplete="new-password" required minLength={12} maxLength={128}/></Field>
        <div><Submit>Şifreyi güncelle</Submit></div>
      </ActionForm>
    </div></>;
}
