const formatter = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul",
});
export const dateTime = (date: Date) => formatter.format(date);
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(s => s[0]?.toLocaleUpperCase("tr-TR")).join("");
