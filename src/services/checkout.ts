import { HTTPClient } from "../http";
import { ResponseMeta } from "../types";

export type CheckoutPaymentMethod = "stripe" | "paypal" | "square" | "cash_app" | "crypto" | "oxapay";

export type CreateCheckoutPayload = {
    /** Defaults to the client's store ID. Must be the store the API key belongs to. */
    store_id?: string;
    product_name: string;
    /** Unit price in MAJOR currency units (9.99), not cents. */
    price: number;
    /** Uppercase ISO code. Must match the store's currency. */
    currency: string;
    payment_method: CheckoutPaymentMethod;
    /** Whole number, 1 or more. Defaults to 1. */
    quantity?: number;
    customer_email?: string;
    customer_name?: string;
    description?: string;
    /** Sellium POSTs here when the order is paid. This is not a browser redirect. */
    return_url?: string;
    /** Alias for `return_url`. */
    success_url?: string;
    /** Sellium POSTs here when the checkout expires or the payment fails. */
    cancel_url?: string;
    metadata?: Record<string, any>;
};

export type Checkout = {
    /** Send the customer here to pay. */
    checkout_url: string;
    /** Same value as `order_id`. */
    checkout_id: string;
    order_id: string;
    payment_method: string;
    expires_at: string | null;
};

export class CheckoutService {
    constructor(private readonly http: HTTPClient) {}

    // POST /checkout
    async create(payload: CreateCheckoutPayload): Promise<{ data: Checkout; meta: ResponseMeta }> {
        return this.http.request("POST", "/checkout", {
            body: { ...payload, store_id: payload.store_id ?? this.http.storeId }
        });
    }
}
