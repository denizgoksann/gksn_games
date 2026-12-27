"use client";
import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/input";
import { AlertCircle, CheckCircle2, LoaderCircle } from "lucide-react";

export type FormAction = (state: ActionState, data: FormData) => Promise<ActionState>;

export function Submit({ children, variant = "primary", className = "" }: { children: ReactNode; variant?: "primary" | "secondary" | "danger" | "ghost"; className?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" className={`button ${variant} ${className}`} disabled={pending} aria-busy={pending}>
    {pending ? <><LoaderCircle size={16} className="spin"/> Bekleyiniz</> : children}
  </button>;
}

export function ActionForm({ action, children, className = "", resetOnSuccess = false, confirm, ...rest }: {
  action: FormAction; children: ReactNode; className?: string; resetOnSuccess?: boolean; confirm?: string; id?: string;
}) {
  const [state, formAction] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.success && resetOnSuccess) form.current?.reset(); }, [state, resetOnSuccess]);
  return <form ref={form} action={formAction} className={className} onSubmit={e => {
    if (confirm && !window.confirm(confirm)) e.preventDefault();
  }} {...rest}>
    {children}
    {state.error && <p className="feedback error" role="alert"><AlertCircle size={16}/>{state.error}</p>}
    {state.success && <p className="feedback success" role="status"><CheckCircle2 size={16}/>{state.success}</p>}
  </form>;
}
