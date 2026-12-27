import Link from "next/link";
import { LogOut } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/auth-actions";
import { Brand, Avatar } from "@/components/ui";
import { Nav } from "@/components/nav";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return <div className="shell">
    <aside className="sidebar">
      <Link href="/" className="brand-link"><Brand/></Link>
      <div className="nav-caption">ÇALIŞMA ALANI</div>
      <Nav admin={user.role === "MASTER_ADMIN"} locked={user.mustChangePassword}/>
      <div className="sidebar-bottom">
        <div className="sidebar-user"><Avatar name={user.name} size="md"/><div className="user-info"><strong>{user.name}</strong><small>{user.role === "MASTER_ADMIN" ? "Master Admin" : "Ekip üyesi"}</small></div>
          <form action={logout}><button className="logout" type="submit" title="Çıkış yap" aria-label="Çıkış yap"><LogOut size={19}/></button></form>
        </div>
      </div>
    </aside>
    <main className="main"><div className="topbar"><span>GKSN Games</span><span className="topbar-user"><Avatar name={user.name}/>{user.name}</span></div><div className="page">{children}</div></main>
  </div>;
}
