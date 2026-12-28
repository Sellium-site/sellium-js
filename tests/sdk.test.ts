// Runs every SDK method against a local mock server. The sample API responses
// are in fixtures.json.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { APIError, SelliumClient, VERSION, verifyWebhookSignature } from "../src/index";

const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const fixtures = read("./fixtures.json");

let server: Server;
let baseUrl: string;
let next = "";
let seen: { method: string; url: string; headers: Record<string, any>; body: any };

before(async () => {
    server = createServer((req, res) => {
        let raw = "";
        req.on("data", (c) => (raw += c));
        req.on("end", () => {
            seen = { method: req.method!, url: req.url!, headers: req.headers, body: raw ? JSON.parse(raw) : undefined };
            if (next === "stall") {
                res.writeHead(200);
                res.write("{");
                return;
            }
            const f = fixtures[next];
            const headers: Record<string, string> = {
                "X-RateLimit-Limit": "10000",
                "X-RateLimit-Remaining": "9999",
                "X-RateLimit-Reset": "1798500000"
            };
            if (f.retry_after) headers["Retry-After"] = f.retry_after;
            res.writeHead(f.status, headers);
            res.end(f.body ? JSON.stringify(f.body) : "");
        });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});
after(() => {
    server.closeAllConnections();
    server.close();
});

const make = (extra = {}) => new SelliumClient({ baseUrl: baseUrl + "/", apiKey: "k", storeId: "s", ...extra });

type Case = [fixture: string, request: string, call: (c: SelliumClient) => Promise<any>, body?: any];
const p = { a: 1 };
const cases: Case[] = [
    ["store.get", "GET /store", (c) => c.store.get()],
    ["products.list", "GET /products?page=2&active=false", (c) => c.products.list({ page: 2, active: false })],
    ["products.get", "GET /products/a%2Fb", (c) => c.products.get("a/b")],
    ["products.create", "POST /products", (c) => c.products.create(p), p],
    ["products.update", "PATCH /products/x", (c) => c.products.update("x", { stock_quantity: null }), { stock_quantity: null }],
    ["products.delete", "DELETE /products/x", (c) => c.products.delete("x")],
    ["orders.list", "GET /orders?status=completed", (c) => c.orders.list({ status: "completed" })],
    ["orders.get", "GET /orders/x", (c) => c.orders.get("x")],
    ["orders.create", "POST /orders", (c) => c.orders.create(p), p],
    ["orders.update", "PATCH /orders/x", (c) => c.orders.update("x", p), p],
    ["coupons.list", "GET /coupons?code=A", (c) => c.coupons.list({ code: "A" })],
    ["coupons.get", "GET /coupons/x", (c) => c.coupons.get("x")],
    ["coupons.create", "POST /coupons", (c) => c.coupons.create(p), p],
    ["coupons.update", "PATCH /coupons/x", (c) => c.coupons.update("x", p), p],
    ["coupons.delete", "DELETE /coupons/x", (c) => c.coupons.delete("x")],
    ["customers.list", "GET /customers?limit=5", (c) => c.customers.list({ limit: 5 })],
    ["customers.get", "GET /customers/a%2Bb%40example.com", (c) => c.customers.get("a+b@example.com")],
    ["customers.topup", "POST /customers/a%2Bb%40example.com/balance/topup", (c) => c.customers.topupBalance("a+b@example.com", { amount: 25 }), { amount: 25 }],
    ["tickets.list", "GET /tickets?priority=low", (c) => c.tickets.list({ priority: "low" })],
    ["tickets.get", "GET /tickets/x", (c) => c.tickets.get("x")],
    ["tickets.reply", "POST /tickets/x/reply", (c) => c.tickets.reply("x", { message: "Hi" }), { message: "Hi" }],
    ["tickets.update", "PATCH /tickets/x", (c) => c.tickets.update("x", { status: "closed" }), { status: "closed" }],
    ["feedback.list", "GET /feedback?rating=5", (c) => c.feedback.list({ rating: 5 })],
    ["feedback.get", "GET /feedback/x", (c) => c.feedback.get("x")],
    ["feedback.update", "PATCH /feedback/x", (c) => c.feedback.update("x", { response: null }), { response: null }],
    ["groups.list", "GET /groups?search=a", (c) => c.groups.list({ search: "a" })],
    ["groups.get", "GET /groups/x", (c) => c.groups.get("x")],
    ["groups.create", "POST /groups", (c) => c.groups.create({ name: "G" }), { name: "G" }],
    ["groups.update", "PATCH /groups/x", (c) => c.groups.update("x", { name: "G" }), { name: "G" }],
    ["groups.delete", "DELETE /groups/x", (c) => c.groups.delete("x")],
    ["blacklist.list", "GET /blacklist?type=ip", (c) => c.blacklist.list({ type: "ip" })],
    ["blacklist.get", "GET /blacklist/x", (c) => c.blacklist.get("x")],
    ["blacklist.create", "POST /blacklist", (c) => c.blacklist.create({ type: "ip", value: "1.1.1.1" }), { type: "ip", value: "1.1.1.1" }],
    ["blacklist.delete", "DELETE /blacklist/x", (c) => c.blacklist.delete("x")]
];

for (const [fixture, request, call, body] of cases) {
    test(fixture, async () => {
        next = fixture;
        const { data, meta } = await call(make());
        assert.equal(`${seen.method} ${seen.url.replace("/api/v1", "")}`, request);
        assert.equal(seen.headers["x-api-key"], "k");
        assert.equal(seen.headers["x-store-id"], "s");
        assert.equal(seen.headers["user-agent"], `@sellium/sdk/${VERSION}`);
        assert.deepEqual(seen.body, body);
        assert.deepEqual(data, fixtures[fixture].body.data);
        assert.deepEqual(meta.rateLimit, { limit: 10000, remaining: 9999, resetSec: 1798500000 });
    });
}

test("checkout.create fills in the store ID unless one is given", async () => {
    next = "checkout.create";
    const payload = { product_name: "VIP", price: 9.99, currency: "USD", payment_method: "stripe" } as const;
    const { data } = await make().checkout.create(payload);
    assert.equal(`${seen.method} ${seen.url}`, "POST /api/v1/checkout");
    assert.deepEqual(seen.body, { ...payload, store_id: "s" });
    assert.equal(data.checkout_id, data.order_id);
    await make().checkout.create({ ...payload, store_id: "other" });
    assert.equal(seen.body.store_id, "other");
});

const failure = async (fixture: string, client = make()): Promise<APIError> => {
    next = fixture;
    const e = await client.store.get().then(() => assert.fail("expected an error"), (err) => err);
    assert.ok(e instanceof APIError, String(e));
    return e;
};

test("API errors carry status, code, message and extra fields", async () => {
    const e = await failure("error.missing_fields");
    assert.equal(e.status, 400);
    assert.equal(e.code, "400");
    assert.match(e.message, /Missing required fields/);
    assert.deepEqual(e.details, { missing_fields: ["price_in_cents", "delivery_type"] });
    assert.equal((await failure("error.unauthorized")).code, "UNAUTHORIZED");
    assert.equal((await failure("error.forbidden")).code, "FORBIDDEN");
    assert.equal((await failure("products.delete_conflict")).details.order_count, 1);
});

test("a 429 exposes how long to wait", async () => {
    const e = await failure("error.rate_limited");
    assert.equal(e.status, 429);
    assert.equal(e.retryAfterSec, Number(fixtures["error.rate_limited"].retry_after));
});

test("an empty error response is still an error", async () => {
    assert.equal((await failure("error.method_not_allowed")).status, 405);
});

test("network failures and timeouts are APIErrors with status 0", async () => {
    const refused = await failure("store.get", make({ baseUrl: "http://127.0.0.1:1" }));
    assert.deepEqual([refused.status, refused.code], [0, "NETWORK_ERROR"]);
    const stalled = await failure("stall", make({ timeoutMs: 200 }));
    assert.deepEqual([stalled.status, stalled.code], [0, "NETWORK_ERROR"]);
});

test("the base URL defaults to production", async () => {
    let url = "";
    const fake = (async (u: any) => ((url = String(u)), new Response('{"success":true,"data":{}}'))) as typeof fetch;
    await new SelliumClient({ apiKey: "k", storeId: "s", fetch: fake }).store.get();
    assert.equal(url, "https://sellium.site/api/v1/store");
});

test("webhook signatures", async () => {
    const body = '{"event":"order.completed","data":{"note":"caf\u00e9"}}';
    const secret = "whsec_test";
    const sig = createHmac("sha256", secret).update(body, "utf8").digest("hex");
    assert.equal(await verifyWebhookSignature(body, sig, secret), true);
    assert.equal(await verifyWebhookSignature(Buffer.from(body), `sha256=${sig}`, secret), true);
    assert.equal(await verifyWebhookSignature(body + " ", sig, secret), false);
    assert.equal(await verifyWebhookSignature(body, sig, "whsec_other"), false);
    assert.equal(await verifyWebhookSignature(body, sig, ""), false);
    for (const bad of [null, undefined, "", "sha256=", "zz", sig.slice(2), "\u00e9".repeat(64)])
        assert.equal(await verifyWebhookSignature(body, bad, secret), false);
});

test("VERSION matches package.json", () => assert.equal(VERSION, read("../package.json").version));
