/** Header names Sellium signs with. */
export const WEBHOOK_SIGNATURE_HEADER = "X-Webhook-Signature";
export const WEBHOOK_EVENT_HEADER = "X-Webhook-Event";
export const WEBHOOK_TIMESTAMP_HEADER = "X-Webhook-Timestamp";
/** Sent on dynamic delivery calls, and only when the product has a webhook secret. */
export const DYNAMIC_DELIVERY_SIGNATURE_HEADER = "X-Sellium-Signature";

export type WebhookEventName =
    | "order.created"
    | "order.completed"
    | "order.canceled"
    | "order.refunded"
    | "order.delivery_failed"
    | "customer.created"
    | "subscription.created"
    | "subscription.renewed"
    | "subscription.past_due"
    | "subscription.canceled"
    | "subscription.expired"
    | "product.created"
    | "product.updated"
    | "product.deleted"
    | "store.updated"
    | "reseller.tier_changed"
    | "reseller.supplier_order.delivered"
    | "reseller.supplier_order.failed";

/** The JSON body of a store event webhook. */
export type WebhookPayload<TData = any> = {
    event: WebhookEventName;
    data: TData;
    timestamp: string;
    store_id: string;
};

/**
 * Check a webhook signature: HMAC-SHA256 over the raw request body, hex encoded.
 *
 * Works for store event webhooks (`X-Webhook-Signature`, bare hex) and dynamic
 * delivery calls (`X-Sellium-Signature`, `sha256=<hex>`). Pass the body exactly
 * as received: parsing and re-serialising the JSON changes the bytes. The
 * comparison is constant time. A missing signature or empty secret is `false`.
 */
export async function verifyWebhookSignature(
    rawBody: string | Uint8Array | ArrayBuffer,
    signature: string | null | undefined,
    secret: string
): Promise<boolean> {
    if (!signature || !secret) return false;

    const hex = signature.trim().replace(/^sha256=/i, "");
    if (!/^[0-9a-f]{64}$/i.test(hex)) return false;
    const expected = new Uint8Array(32);
    for (let i = 0; i < 32; i++) expected[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);

    const encoder = new TextEncoder();
    const body = typeof rawBody === "string" ? encoder.encode(rawBody) : rawBody;

    const subtle = await getSubtle();
    const key = await subtle.importKey(
        "raw",
        encoder.encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["verify"]
    );
    return subtle.verify("HMAC", key, expected, body as BufferSource);
}

async function getSubtle(): Promise<SubtleCrypto> {
    if (globalThis.crypto?.subtle) return globalThis.crypto.subtle;
    // Node 18 has Web Crypto but not as a global. The name is held in a variable
    // so browser bundlers do not try to resolve it.
    const name = "node:crypto";
    const mod: any = await import(/* webpackIgnore: true */ /* @vite-ignore */ name);
    return mod.webcrypto.subtle;
}
