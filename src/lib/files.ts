export const MAX_FILE_SIZE = 10 * 1024 * 1024;
const allowed: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif",
  pdf: "application/pdf", doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain", csv: "text/csv", md: "text/markdown", zip: "application/zip",
};
export const acceptedExtensions = Object.keys(allowed).map(ext => "." + ext).join(",");
export function fileType(name: string) {
  const sanitized = name.split(/[\\/]/).pop()?.replace(/[\u0000-\u001f\u007f]/g, "").trim() || "";
  const ext = sanitized.split(".").pop()?.toLowerCase() || "";
  if (!sanitized || sanitized.length > 255 || !Object.hasOwn(allowed, ext)) return null;
  return { name: sanitized, mimeType: allowed[ext] };
}
export function disposition(name: string) {
  return "attachment; filename=\"download\"; filename*=UTF-8''" + encodeURIComponent(name).replace(/['()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());
}
export function formatSize(size: number) {
  return size < 1024 ? `${size} B` : size < 1024 * 1024 ? `${(size / 1024).toFixed(1)} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`;
}
