import Link from "next/link";
import { FolderX } from "lucide-react";
export default function NotFound() {
  return <div className="card empty not-found"><FolderX size={38}/><h1>Sayfa bulunamadı</h1><p>Aradığınız kayıt mevcut değil veya erişim yetkiniz yok.</p><Link className="button primary" href="/">Projelere dön</Link></div>;
}
