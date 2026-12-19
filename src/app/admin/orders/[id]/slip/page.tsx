import { notFound } from "next/navigation";
import { PrintButton } from "@/components/admin/print-button";
import { getOrder } from "@/lib/admin-data";
import { DELIVERY, SITE } from "@/lib/config";
import { formatDateTime, formatKES } from "@/lib/format";

export default async function PackingSlip({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = await getOrder(id);
  if (!o) notFound();
  return (
    <div className="mx-auto max-w-2xl bg-white p-8 text-black print:p-0">
      <div className="no-print mb-6 flex justify-end"><PrintButton /></div>
      <div className="flex items-start justify-between border-b-2 border-black pb-4">
        <div><p className="font-display text-2xl font-black">CLEAN<span className="text-[#C8102E]">SPARES</span></p><p className="text-xs">{SITE.address} · {SITE.phone}</p></div>
        <div className="text-right"><p className="text-xs uppercase tracking-wider">Packing slip</p><p className="font-mono text-2xl font-black">{o.order_number}</p><p className="text-xs">{formatDateTime(o.created_at)}</p></div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-6 text-sm">
        <div><p className="text-xs font-bold uppercase">Deliver to</p><p className="mt-1 font-semibold">{o.customer_name}</p><p>{o.phone}</p><p>{[o.town, o.county].filter(Boolean).join(", ")}</p>{o.landmark && <p>{o.landmark}</p>}</div>
        <div><p className="text-xs font-bold uppercase">Method</p><p className="mt-1">{DELIVERY[o.delivery_method].label}</p><p className="mt-2 text-xs font-bold uppercase">Payment</p><p>{o.payment_method === "mpesa" ? "M-Pesa" : "COLLECT ON DELIVERY"} – {o.payment_status === "paid" ? "PAID" : `DUE ${formatKES(o.total)}`}</p></div>
      </div>
      <table className="mt-6 w-full border-collapse text-sm">
        <thead><tr className="border-b border-black text-left"><th className="py-2">✓</th><th className="py-2">Part no.</th><th className="py-2">Description</th><th className="py-2 text-right">Qty</th></tr></thead>
        <tbody>{o.items.map((i, n) => <tr key={n} className="border-b border-neutral-300"><td className="py-2.5 pr-2"><span className="inline-block size-4 border border-black" /></td><td className="py-2.5 pr-3 font-mono">{i.part_number}</td><td className="py-2.5">{i.name}</td><td className="py-2.5 text-right text-lg font-bold">{i.quantity}</td></tr>)}</tbody>
      </table>
      {o.notes && <p className="mt-4 text-sm"><b>Notes:</b> {o.notes}</p>}
      <div className="mt-10 grid grid-cols-2 gap-8 text-xs"><p className="border-t border-black pt-1">Packed by</p><p className="border-t border-black pt-1">Received by (name & signature)</p></div>
      <p className="mt-8 text-center text-xs">Thank you for choosing Clean Spares · Returns within 7 days, unused & in original packaging</p>
    </div>
  );
}
