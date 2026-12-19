const kes = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });

/** "Ksh 2,800" */
export const formatKES = (n: number) => `Ksh ${kes.format(Math.round(n))}`;

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** Accepts 07XX…, 01XX…, +2547…, 2541… → returns "+2547XXXXXXXX" or null. */
export function normalizeKenyanPhone(raw: string): string | null {
  const d = raw.replace(/[\s\-()]/g, "");
  const m = d.match(/^(?:\+?254|0)([17]\d{8})$/);
  return m ? `+254${m[1]}` : null;
}

export const normalizePart = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export const vehicleLabel = (v: { make: string; model: string; year?: number }) =>
  `${v.make} ${v.model}${v.year ? " " + v.year : ""}`;

export function whatsappLink(number: string, text: string) {
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}
