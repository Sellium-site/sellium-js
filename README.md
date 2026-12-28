# @sellium/sdk

Official TypeScript/JavaScript SDK for the Sellium API, providing typed access to stores, products, orders, customers, tickets, and more.

This SDK is designed to be **TypeScript-first**, while remaining fully compatible with JavaScript projects.

---

## Features

- Covers every endpoint of the Sellium API v1
- TypeScript-first with generated type definitions
- Webhook signature verification
- Works in Node.js (18+), Bun, Deno, and modern browsers
- Clean service-based API structure
- Built-in rate limit metadata
- Zero runtime dependencies

---

## Requirements

- Node.js **18+** (or any runtime with `fetch`)
- npm, pnpm, or yarn

---

## Installation

```bash
npm install @sellium/sdk
```

---

## Quick Start

```ts
import { SelliumClient } from "@sellium/sdk";

const client = new SelliumClient({
  apiKey: "YOUR_API_KEY",
  storeId: "YOUR_STORE_ID",
});

const { data, meta } = await client.products.list({ page: 1, limit: 20 });
console.log("Products:", data.products.length);

if (meta.rateLimit) {
  console.log("Rate remaining:", meta.rateLimit.remaining);
}
```

---

## Authentication

All requests automatically include:

- `X-API-Key`
- `X-Store-ID`

These are configured once when creating the client.

---

## Client Configuration

```ts
const client = new SelliumClient({
  baseUrl: "https://sellium.site/api/v1", // the default
  apiKey: process.env.SELLIUM_API_KEY!,
  storeId: process.env.SELLIUM_STORE_ID!,
  userAgent: "my-app/1.0",
  timeoutMs: 30_000,
});
```

---

## Services Overview

The SDK exposes one service per API group:

- `client.store`
- `client.products`
- `client.orders`
- `client.coupons`
- `client.customers`
- `client.tickets`
- `client.feedback`
- `client.groups`
- `client.blacklist`
- `client.checkout`

Every method returns `{ data, meta }`, where `data` is the `data` object of the API response.

---

## Example Usage

### Products

```ts
await client.products.list({ page: 1, limit: 25 });
await client.products.get("product_id");
await client.products.create({
  name: "Example Product",
  price_in_cents: 999,
  delivery_type: "file",
});
```

### Orders

```ts
await client.orders.list({ status: "pending" });
await client.orders.get("order_id");
await client.orders.update("order_id", { status: "completed" });
```

Orders cannot be deleted through the API. Set `status` to `canceled` instead. The
customer pays for a pending order at `https://checkout.sellium.site/checkout/{orderId}`.

### Checkout

Charge for something that is not a product in your store. `price` is in major
units (`9.99`), not cents, and `currency` must match the store's currency.

```ts
const { data } = await client.checkout.create({
  product_name: "VIP access",
  price: 9.99,
  currency: "USD",
  payment_method: "stripe",
  metadata: { user_id: "42" },
});
console.log(data.checkout_url);
```

### Store credit

```ts
const { data } = await client.customers.topupBalance("customer@example.com", {
  amount: 25, // major units, not cents
});
console.log(data.checkout_url);
```

### Tickets

```ts
await client.tickets.list({ status: "open" });
await client.tickets.reply("ticket_id", {
  message: "Thanks for reaching out, we'll help you shortly.",
});
```

---

## Webhooks

Verify the signature against the **raw** request body, before parsing it:

```ts
import { verifyWebhookSignature, type WebhookPayload } from "@sellium/sdk";

export async function POST(req: Request) {
  const body = await req.text();
  const ok = await verifyWebhookSignature(
    body,
    req.headers.get("X-Webhook-Signature"),
    process.env.SELLIUM_WEBHOOK_SECRET!
  );
  if (!ok) return new Response("Bad signature", { status: 401 });

  const event: WebhookPayload = JSON.parse(body);
  if (event.event === "order.completed") {
    // event.data
  }
  return new Response("ok");
}
```

The same function verifies dynamic delivery calls: pass their `X-Sellium-Signature` header.

---

## Rate Limits

An API key may make 10,000 requests a minute and 100,000 an hour.
Rate limit information is returned with every request:

```ts
const { meta } = await client.products.list();

if (meta.rateLimit) {
  console.log(meta.rateLimit.remaining);
  console.log(new Date(meta.rateLimit.resetSec * 1000)); // a Unix timestamp in seconds
}
```

Past the limit the API answers `429`, and `err.retryAfterSec` says how long to wait. The SDK does not retry by itself.

---

## Error Handling

Errors throw a typed `APIError`:

```ts
import { APIError } from "@sellium/sdk";

try {
  await client.products.get("invalid_id");
} catch (err) {
  if (err instanceof APIError) {
    console.error(err.status, err.code, err.message, err.details);
  }
}
```

`err.code` is `UNAUTHORIZED`, `FORBIDDEN` or `INSUFFICIENT_STOCK` where the API names the
problem, otherwise the status as a string (`"404"`). `err.details` holds extra fields such as
`missing_fields`. If the request never got a response, `err.status` is `0` and `err.code` is
`NETWORK_ERROR`.

---

## Running Examples Locally

```bash
npm install
npm run build
npx tsx examples/basic.ts
```

---

## Project Structure

```text
sellium-js/
├── src/
│   ├── client.ts
│   ├── http.ts
│   ├── errors.ts
│   ├── types.ts
│   ├── webhooks.ts
│   └── services/
├── examples/
│   └── basic.ts
├── tests/
├── package.json
├── tsconfig.json
└── README.md
```

---

## License

MIT License

---
## Contributing

Pull requests are welcome.  
Please make sure `npm run typecheck` and `npm test` pass before submitting.

---

## Support

For questions or issues related to the Sellium API, please refer to the official Sellium documentation or open an issue in this repository.
