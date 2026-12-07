# PRINTIFY API INTEGRATION CONTRACTS & PAYLOADS

## 1. AUTHENTICATION & BASE URL
- **Base URL:** `https://printify.com`
- **Headers:**
  ```json
  {
    "Authorization": "Bearer \${PRINTIFY_API_TOKEN}",
    "Content-Type": "application/json;charset=utf-8",
    "User-Agent": "NodeJS-POD-Storefront"
  }
  ```

## 2. SUBMIT ORDER TO PRINTIFY
- **Endpoint:** `POST /v1/shops/${PRINTIFY_SHOP_ID}/orders.json`
- **Request Payload Mapping (From Internal `Order` + `OrderItem`):**
```json
{
  "external_id": "ORD-849201",
  "label": "ORD-849201",
  "line_items": [
    {
      "product_id": "65f1a2b3c4d5e6f7a8b9c0d1",
      "variant_id": 12345,
      "quantity": 1
    }
  ],
  "shipping_method": 1,
  "is_printify_express": false,
  "is_economy_shipping": false,
  "send_shipping_notification": false,
  "address_to": {
    "first_name": "John",
    "last_name": "Doe",
    "email": "john.doe@example.com",
    "phone": "0000000000",
    "country": "US",
    "region": "CA",
    "address1": "123 Market Street",
    "address2": "Apt 4B",
    "city": "San Francisco",
    "zip": "94105"
  }
}
```
- **Implementation Notes for Agent:**
  - `shipping_method: 1` corresponds to Standard Shipping.
  - Split `customerName` into `first_name` (first token) and `last_name` (remaining tokens, fallback to `"Customer"` if single word).
  - `variant_id` MUST be parsed as an `Integer` (`Number(variant.providerVariantId)`), NOT a string.
  - Set `send_shipping_notification: false` because our system sends branded tracking emails via Resend.
- **Success Response (`200 OK`):**
```json
{
  "id": "5a96f649b2439217d070f507"
}
```
  -> Save `response.id` to `Order.podOrderId` and set `Order.fulfillmentStatus = "SUBMITTED"`.

## 3. WEBHOOK: SHIPMENT CREATED (TRACKING UPDATE)
- **Event Type:** `order:shipment:created`
- **Signature Verification:** Printify sends `X-Pfy-Signature` header (`sha256=<hex_hmac>`). Verify using `crypto.createHmac('sha256', PRINTIFY_WEBHOOK_SECRET).update(rawBody).digest('hex')`.
- **Incoming Webhook Payload:**
```json
{
  "id": "event_uuid_12345",
  "type": "order:shipment:created",
  "created_at": "2026-12-04 10:00:00+00:00",
  "resource": {
    "id": "5a96f649b2439217d070f507",
    "type": "order",
    "data": {
      "shop_id": 123456,
      "shipped_at": "2026-12-04 09:55:00+00:00",
      "carrier": {
        "code": "USPS",
        "tracking_number": "9400111899223344556677",
        "tracking_url": "https://usps.com"
      }
    }
  }
}
```
- **Action for Agent:**
  - Look up `Order` where `podOrderId === payload.resource.id`.
  - Update `fulfillmentStatus = "SHIPPED"`, `trackingCarrier = data.carrier.code`, `trackingNumber = data.carrier.tracking_number`, `trackingUrl = data.carrier.tracking_url`.
  - Send tracking email to `Order.customerEmail` via `email.service.ts`.
