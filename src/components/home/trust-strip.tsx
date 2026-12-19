import { ShieldCheck, Smartphone, Truck, Zap } from "lucide-react";

const items = [
  { icon: ShieldCheck, title: "Genuine parts guarantee", text: "Authentic or your money back" },
  { icon: Zap, title: "Same-day Nairobi delivery", text: "Order by 3pm, boda to your garage" },
  { icon: Truck, title: "Countrywide courier", text: "1–2 days to any county" },
  { icon: Smartphone, title: "M-Pesa payments", text: "Pay securely on your phone" },
];

export function TrustStrip({ dark = false }: { dark?: boolean }) {
  return (
    <div className={`grid grid-cols-2 gap-px overflow-hidden rounded-[12px] border lg:grid-cols-4 ${dark ? "border-white/10 bg-white/10" : "border-line bg-line"}`}>
      {items.map(({ icon: Icon, title, text }) => (
        <div key={title} className={`flex items-start gap-3 p-4 sm:p-5 ${dark ? "bg-graphite" : "bg-elevated"}`}>
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand/10 text-brand"><Icon className="size-5" /></span>
          <div>
            <p className={`text-sm font-bold leading-tight ${dark ? "text-white" : ""}`}>{title}</p>
            <p className={`mt-0.5 text-xs ${dark ? "text-white/60" : "text-muted"}`}>{text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
