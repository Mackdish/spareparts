"use client";
import { usePathname } from "next/navigation";
import { SITE } from "@/lib/config";
import { whatsappLink } from "@/lib/format";

export function WhatsAppIcon({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.7.6.7.2 1.3.2 1.8.1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 0 1 2.2 12C2.2 6.6 6.6 2.2 12 2.2c2.6 0 5.1 1 6.9 2.9a9.7 9.7 0 0 1 2.9 6.9c0 5.4-4.4 9.8-9.8 9.8zm8.4-18.2A11.8 11.8 0 0 0 12 0C5.4 0 .1 5.3.1 11.9c0 2.1.6 4.1 1.6 5.9L0 24l6.3-1.7a11.9 11.9 0 0 0 5.7 1.5c6.6 0 11.9-5.3 11.9-11.9 0-3.2-1.2-6.2-3.5-8.3z" />
    </svg>
  );
}

export function WhatsAppFloat() {
  const path = usePathname();
  if (path.startsWith("/admin")) return null;
  const onClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const product = document.querySelector<HTMLElement>("[data-wa-product]")?.dataset.waProduct;
    const text = product
      ? `Hi Clean Spares, I'm interested in ${product}. ${location.href}`
      : `Hi Clean Spares, I need help finding a part. I'm on: ${document.title} – ${location.href}`;
    e.currentTarget.href = whatsappLink(SITE.whatsapp, text);
  };
  return (
    <a
      href={whatsappLink(SITE.whatsapp, "Hi Clean Spares")}
      onClick={onClick}
      target="_blank"
      rel="noopener"
      aria-label="Chat with us on WhatsApp"
      className={`no-print fixed ${path.startsWith("/product/") ? "bottom-24 lg:bottom-6" : "bottom-5"} right-4 z-50 grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-[0_10px_30px_-8px_rgba(37,211,102,.7)] transition hover:scale-105 active:scale-95 sm:right-6`}
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}
