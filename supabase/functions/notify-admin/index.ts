// Sends admin notifications (new order, part request, trade application).
// Uses Resend if RESEND_API_KEY is set; otherwise just logs. Called from the Next.js server
// with the service-role key. Set ADMIN_EMAIL and RESEND_FROM as function secrets.
Deno.serve(async (req) => {
  const { type, subject, lines } = await req.json().catch(() => ({}));
  const text = [subject, "", ...(lines ?? [])].join("\n");
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) {
    console.log("[notify-admin]", type, text);
    return Response.json({ status: "logged" });
  }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: Deno.env.get("RESEND_FROM") ?? "Clean Spares <notifications@cleanspares.co.ke>",
      to: [Deno.env.get("ADMIN_EMAIL")],
      subject: `[Clean Spares] ${subject}`,
      text,
    }),
  });
  return Response.json({ status: r.ok ? "sent" : "failed" });
});
