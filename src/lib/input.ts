import { z } from "zod";
export const field = (data: FormData, name: string) => String(data.get(name) ?? "");
export const text = (max: number) => z.string().trim().min(1, "Bu alan zorunludur.").max(max, `En fazla ${max} karakter giriniz.`);
export const optionalText = (max: number) => z.string().trim().max(max, `En fazla ${max} karakter giriniz.`);
export const identifier = z.string().regex(/^[a-z0-9]{20,40}$/i, "Geçersiz kayıt.");
export const email = z.string().trim().toLowerCase().email("Geçerli e-posta giriniz.").max(191);
export const password = z.string().min(1, "Şifre boş olamaz.").max(128, "Şifre en fazla 128 karakter olabilir.");
export function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new InputError(result.error.issues[0]?.message ?? "Geçersiz veri.");
  return result.data;
}
export class InputError extends Error {}
export type ActionState = { error?: string; success?: string };
