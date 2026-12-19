// M-Pesa STK push (Lipa na M-Pesa Online) – Safaricom Daraja.
// STATUS: scaffolded. Set the MPESA_* secrets and this function starts sending real STK prompts.
//   supabase secrets set MPESA_ENV=sandbox MPESA_CONSUMER_KEY=... MPESA_CONSUMER_SECRET=... \
//     MPESA_SHORTCODE=... MPESA_PASSKEY=... MPESA_CALLBACK_URL=https://<ref>.functions.supabase.co/mpesa-callback
// Body: { order_number: string, phone: string }
// The amount is always read from the order in the database – never from the request.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const { order_number, phone } = await req.json().catch(() => ({}));
  if (!order_number || !phone) return json({ error: "order_number and phone are required" }, 400);

  const env = (k: string) => Deno.env.get(k) ?? "";
  if (!env("MPESA_CONSUMER_KEY") || !env("MPESA_PASSKEY")) {
    return json({ status: "not_configured", message: "M-Pesa is not connected yet. Order stays 'awaiting_payment'." });
  }

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const { data: order } = await db.from("orders").select("id,total,phone,status").eq("order_number", order_number).single();
  if (!order) return json({ error: "Order not found" }, 404);
  if (order.status !== "awaiting_payment") return json({ error: "Order is not awaiting payment" }, 409);

  const base = env("MPESA_ENV") === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";
  const auth = btoa(`${env("MPESA_CONSUMER_KEY")}:${env("MPESA_CONSUMER_SECRET")}`);
  const tokenRes = await fetch(`${base}/oauth/v1/generate?grant_type=client_credentials`, { headers: { Authorization: `Basic ${auth}` } });
  const { access_token } = await tokenRes.json();

  const ts = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
  const password = btoa(`${env("MPESA_SHORTCODE")}${env("MPESA_PASSKEY")}${ts}`);
  const msisdn = "254" + String(phone).replace(/\D/g, "").slice(-9);

  const res = await fetch(`${base}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: env("MPESA_SHORTCODE"),
      Password: password,
      Timestamp: ts,
      TransactionType: "CustomerBuyGoodsOnline", // use CustomerPayBillOnline for a Paybill
      Amount: Math.ceil(Number(order.total)),
      PartyA: msisdn,
      PartyB: env("MPESA_TILL") || env("MPESA_SHORTCODE"),
      PhoneNumber: msisdn,
      CallBackURL: env("MPESA_CALLBACK_URL"),
      AccountReference: order_number,
      TransactionDesc: `Clean Spares ${order_number}`,
    }),
  });
  const body = await res.json();
  if (body.CheckoutRequestID) {
    await db.from("orders").update({ mpesa_checkout_request_id: body.CheckoutRequestID }).eq("id", order.id);
    return json({ status: "sent", checkout_request_id: body.CheckoutRequestID });
  }
  return json({ status: "error", detail: body }, 502);
});
