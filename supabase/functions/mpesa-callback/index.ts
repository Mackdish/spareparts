// Daraja STK callback. Marks the order paid and moves it to "received".
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const payload = await req.json().catch(() => null);
  const cb = payload?.Body?.stkCallback;
  if (!cb) return new Response("bad request", { status: 400 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: order } = await db.from("orders").select("id,total").eq("mpesa_checkout_request_id", cb.CheckoutRequestID).single();
  if (!order) return Response.json({ ResultCode: 0, ResultDesc: "ignored" });

  if (cb.ResultCode === 0) {
    const items: { Name: string; Value?: unknown }[] = cb.CallbackMetadata?.Item ?? [];
    const get = (n: string) => items.find((i) => i.Name === n)?.Value;
    const amount = Number(get("Amount") ?? 0);
    if (amount + 1 < Number(order.total)) {
      await db.from("orders").update({ payment_status: "failed", notes: `Underpaid: ${amount}` }).eq("id", order.id);
    } else {
      await db.from("orders").update({ payment_status: "paid", status: "received", mpesa_receipt: String(get("MpesaReceiptNumber") ?? "") }).eq("id", order.id);
    }
  } else {
    await db.from("orders").update({ payment_status: "failed" }).eq("id", order.id);
  }
  return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
});
