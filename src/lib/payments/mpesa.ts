import "server-only";
import { DEMO_MODE } from "../env";
import { supabaseService } from "../supabase/server";

/**
 * ============================================================================
 *  M-PESA PAYMENT MODULE  (isolated on purpose – connect Daraja here)
 * ============================================================================
 *  Flow today:
 *   1. Checkout creates the order via place_order() with status "awaiting_payment".
 *   2. requestStkPush() is called. Until Daraja is connected it returns
 *      { status: "not_configured" } and the customer is shown Till payment
 *      instructions as a fallback.
 *
 *  To go live (next step):
 *   - Set the MPESA_* secrets on the `mpesa-stk-push` edge function
 *     (see supabase/functions/mpesa-stk-push/index.ts).
 *   - Point Daraja's callback at the `mpesa-callback` function, which marks the
 *     order paid and moves it to "received".
 *   - Set MPESA_ENABLED=true in the Next.js env so this module calls the function.
 * ============================================================================
 */

export type StkResult =
  | { status: "sent"; checkoutRequestId: string }
  | { status: "not_configured" }
  | { status: "error"; message: string };

export async function requestStkPush(orderNumber: string, phone: string): Promise<StkResult> {
  if (DEMO_MODE || process.env.MPESA_ENABLED !== "true") return { status: "not_configured" };
  try {
    const { data, error } = await supabaseService().functions.invoke("mpesa-stk-push", {
      body: { order_number: orderNumber, phone },
    });
    if (error) return { status: "error", message: error.message };
    if (data?.status === "sent") return { status: "sent", checkoutRequestId: data.checkout_request_id };
    if (data?.status === "not_configured") return { status: "not_configured" };
    return { status: "error", message: "Could not start M-Pesa payment" };
  } catch (e) {
    return { status: "error", message: e instanceof Error ? e.message : "M-Pesa error" };
  }
}
