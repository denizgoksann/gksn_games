import { redirect } from "next/navigation";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { getUser } from "@/lib/auth";
import { login } from "@/app/auth-actions";
import { ActionForm, Submit } from "@/components/action-form";
import { Brand, Field } from "@/components/ui";

export default async function LoginPage() {
  const user = await getUser();
  if (user) redirect(user.mustChangePassword ? "/account" : "/");
  return <div className="login-page">
    <div className="login-visual"><Brand/><div className="login-art" aria-hidden="true"><div className="art-grid"/><div className="art-card one"><span/><i/><i/><i/></div><div className="art-card two"><span/><i/><i/></div><div className="art-card three"><span/><i/><i/><i/></div></div>
      <div className="login-message"><h1>Birlikte üretin.<br/>Birlikte ilerleyin.</h1><p>Projelerinizi, görevlerinizi ve ekip çalışmalarınızı tek bir yerde yönetin.</p></div></div>
    <div className="login-panel"><div className="login-box">
      <div className="login-icon"><LockKeyhole size={23}/></div>
      <h1>Çalışma alanına giriş</h1><p className="muted">Ekip hesabınız ile devam edin.</p>
      <ActionForm action={login} className="form-stack">
        <Field label="E-posta"><input name="email" type="email" autoComplete="username" placeholder="ornek@ekip.com" required maxLength={191}/></Field>
        <Field label="Şifre"><input name="password" type="password" autoComplete="current-password" placeholder="Şifreniz" required maxLength={128}/></Field>
        <Submit className="full">Giriş yap <ArrowRight size={18}/></Submit>
      </ActionForm>
    </div></div>
  </div>;
}
