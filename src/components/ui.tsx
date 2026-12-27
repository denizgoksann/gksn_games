import { cloneElement, isValidElement, type ReactNode } from "react";
import { initials, dateTime } from "@/lib/format";
import { Layers3 } from "lucide-react";

export function Brand() {
  return <div className="brand"><span className="brand-symbol"><Layers3 size={25} strokeWidth={2.5}/></span><div><strong>GKSN<span>.</span></strong><small>GAMES / WORKSPACE</small></div></div>;
}
export function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "md" | "lg" }) {
  return <span className={`avatar ${size}`} aria-hidden="true">{initials(name)}</span>;
}
export function Person({ name, date }: { name: string; date?: Date }) {
  return <span className="person"><Avatar name={name}/><span>{name}{date && <small> · {dateTime(date)}</small>}</span></span>;
}
export function Empty({ icon, title, description }: { icon: ReactNode; title: string; description?: string }) {
  return <div className="empty"><div className="empty-icon">{icon}</div><strong>{title}</strong>{description && <p>{description}</p>}</div>;
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{isValidElement<{"aria-label"?: string}>(children) && children.type === "select" ? cloneElement(children, {"aria-label": label}) : children}</label>;
}
export function Hidden({ name, value }: { name: string; value: string }) {
  return <input type="hidden" name={name} value={value}/>;
}
