"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderKanban, Users, Settings2 } from "lucide-react";

export function Nav({ admin, locked }: { admin: boolean; locked: boolean }) {
  const path = usePathname();
  const items = [
    ...(!locked ? [{ href: "/", name: "Projeler", icon: FolderKanban, active: path === "/" || path.startsWith("/projects/") }] : []),
    ...(!locked && admin ? [{ href: "/admin/users", name: "Üye yönetimi", icon: Users, active: path.startsWith("/admin") }] : []),
    { href: "/account", name: "Hesabım", icon: Settings2, active: path === "/account" },
  ];
  return <nav className="nav" aria-label="Ana menü">{items.map(({ href, name, icon: Icon, active }) =>
    <Link key={href} href={href} className={active ? "nav-link active" : "nav-link"} aria-current={active ? "page" : undefined}><Icon size={19}/><span>{name}</span></Link>
  )}</nav>;
}
