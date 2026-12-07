// Loaded only by the local PayPal contract test server; never by the application.
const actualFetch = globalThis.fetch;
const orders = new Map();
const json = (body, status = 200) => Response.json(body, { status });
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (["127.0.0.1", "localhost"].includes(url.hostname)) return actualFetch(input, init);
  if (url.hostname !== "api-m.sandbox.paypal.com") throw new Error("External requests are blocked by the test fixture.");
  const headers = new Headers(init?.headers);
  if (url.pathname === "/v1/oauth2/token") {
    return headers.get("authorization") === `Basic ${Buffer.from("fixture-client:fixture-secret").toString("base64")}`
      && init.body === "grant_type=client_credentials" ? json({ access_token: "fixture-token", expires_in: 300 }) : json({}, 401);
  }
  if (headers.get("authorization") !== "Bearer fixture-token") return json({}, 401);
  const body = init?.body ? JSON.parse(init.body) : undefined;
  if (url.pathname === "/v2/checkout/orders" && init?.method === "POST") {
    const unit = body.purchase_units?.[0];
    if (body.intent !== "CAPTURE" || unit?.amount?.currency_code !== "USD" || !unit.shipping?.address?.country_code || headers.get("paypal-request-id")?.length > 38) return json({}, 400);
    const id = `MOCKPP${orders.size + 1}`;
    orders.set(id, { id, unit });
    return json({ id, status: "PAYER_ACTION_REQUIRED" }, 201);
  }
  if (url.pathname === "/v1/notifications/verify-webhook-signature") {
    const rawEventPreserved = init.body.endsWith(`"webhook_event":${JSON.stringify(body.webhook_event, null, 2)}}`);
    const valid = rawEventPreserved && body.webhook_id === "fixture-webhook" && body.transmission_sig === "fixture-valid" && body.transmission_id && body.transmission_time && body.cert_url && body.auth_algo;
    return json({ verification_status: valid ? "SUCCESS" : "FAILURE" });
  }
  const match = url.pathname.match(/^\/v2\/checkout\/orders\/(MOCKPP\d+)(\/capture)?$/);
  if (!match || !orders.has(match[1])) return json({}, 404);
  const { id, unit } = orders.get(match[1]);
  const isRecovery = unit.shipping.name.full_name === "Recover Capture";
  if (match[2] && isRecovery) return json({ details: [{ issue: "ORDER_ALREADY_CAPTURED" }] }, 422);
  if (match[2] && headers.get("paypal-request-id")?.length > 38) return json({}, 400);
  if (!match[2] && !isRecovery) return json({}, 404);
  return json({ id, status: "COMPLETED", purchase_units: [{ reference_id: unit.reference_id, payments: { captures: [{
    id: `CAP${id}`, status: "COMPLETED", final_capture: true,
    amount: unit.shipping.name.full_name === "Wrong Amount" ? { value: "0.01", currency_code: "USD" } : unit.amount,
  }] } }] });
};
