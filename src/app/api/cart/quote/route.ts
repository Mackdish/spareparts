import { NextResponse } from "next/server";
import { quoteCart } from "@/lib/orders";
import type { DeliveryMethod } from "@/lib/types";
import { getViewer } from "@/lib/viewer";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.items)) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const items = body.items.slice(0, 50).map((i: { productId: string; quantity: number }) => ({ productId: String(i.productId), quantity: Number(i.quantity) || 1 }));
  const delivery = ["pickup", "boda", "outskirts", "courier"].includes(body.delivery) ? (body.delivery as DeliveryMethod) : undefined;
  const quote = await quoteCart(await getViewer(), items, typeof body.promo === "string" ? body.promo.slice(0, 30) : undefined, delivery);
  return NextResponse.json(quote);
}
