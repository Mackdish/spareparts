import type { DeliveryMethod } from "./types";

export const SITE = {
  name: "Clean Spares",
  tagline: "Genuine & quality spare parts for Japanese and commercial vehicles",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "2547XXXXXXXX",
  till: process.env.NEXT_PUBLIC_MPESA_TILL || "TILL NUMBER",
  phone: process.env.NEXT_PUBLIC_STORE_PHONE || "+254 7XX XXX XXX",
  email: process.env.NEXT_PUBLIC_STORE_EMAIL || "sales@cleanspares.co.ke",
  address: "Kirinyaga Road, Nairobi CBD",
  hours: "Mon–Sat, 8am – 6pm",
  mapQuery: "Kirinyaga Road, Nairobi",
  socials: {
    facebook: "https://facebook.com/",
    instagram: "https://instagram.com/",
    tiktok: "https://tiktok.com/",
    x: "https://x.com/",
  },
};

export const DELIVERY: Record<DeliveryMethod, { label: string; fee: number; eta: string; nairobi: boolean }> = {
  pickup: { label: "Pickup at shop", fee: 0, eta: "Ready in 1–2 hours", nairobi: true },
  boda: { label: "Boda delivery within Nairobi", fee: 300, eta: "Same day", nairobi: true },
  outskirts: { label: "Nairobi outskirts", fee: 500, eta: "Same day / next morning", nairobi: true },
  courier: { label: "Upcountry courier", fee: 600, eta: "1–2 days", nairobi: false },
};

export const GRADE_LABEL = { genuine: "Genuine", oem: "OEM-equivalent", budget: "Budget" } as const;

export const ORDER_STEPS = ["received", "confirmed", "packed", "dispatched", "delivered"] as const;
export const STATUS_LABEL: Record<string, string> = {
  awaiting_payment: "Awaiting payment",
  received: "Received",
  confirmed: "Confirmed",
  packed: "Packed",
  dispatched: "Dispatched",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const COUNTIES = [
  "Nairobi", "Kiambu", "Machakos", "Kajiado", "Murang'a", "Nakuru", "Mombasa", "Kisumu", "Uasin Gishu", "Nyeri",
  "Kirinyaga", "Embu", "Meru", "Tharaka-Nithi", "Kitui", "Makueni", "Nyandarua", "Laikipia", "Narok", "Bomet",
  "Kericho", "Nandi", "Kakamega", "Vihiga", "Bungoma", "Busia", "Siaya", "Kisii", "Nyamira", "Homa Bay", "Migori",
  "Trans Nzoia", "Elgeyo-Marakwet", "Baringo", "West Pokot", "Samburu", "Turkana", "Isiolo", "Marsabit",
  "Kilifi", "Kwale", "Taita-Taveta", "Lamu", "Tana River", "Garissa", "Wajir", "Mandera",
];

export const NAIROBI_COUNTIES = ["Nairobi", "Kiambu", "Machakos", "Kajiado"];
