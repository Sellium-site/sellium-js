import { HTTPClient } from "../http";
import { QueryParams, ResponseMeta } from "../types";

export type TopupBalancePayload = {
    /** Amount in MAJOR currency units (10.00), not cents. From 5 to 1,000,000. */
    amount: number;
    customer_name?: string;
    /** Sellium POSTs here when the top-up is paid. This is not a browser redirect. */
    return_url?: string;
    /** Sellium POSTs here when the checkout expires or the payment fails. */
    cancel_url?: string;
    metadata?: Record<string, any>;
};

export type BalanceTopup = {
    /** Send the customer here to pay. */
    checkout_url: string;
    order_id: string;
    amount_cents: number;
    amount_formatted: string;
    currency: string;
    /** The balance BEFORE this top-up. It grows once the order is paid. */
    customer: { email: string; balance_in_cents: number; balance_formatted: string };
    expires_at: string | null;
};

export class CustomersService {
    constructor(private readonly http: HTTPClient) {}

    // GET /customers
    async list(params?: {
        page?: number;
        limit?: number;
        email?: string;
    }): Promise<{ data: any; meta: ResponseMeta }> {
        const query: QueryParams = {
            page: params?.page,
            limit: params?.limit,
            email: params?.email
        };
        return this.http.request("GET", "/customers", { query });
    }

    // GET /customers/{email}
    async get(email: string): Promise<{ data: any; meta: ResponseMeta }> {
        const encoded = encodeURIComponent(email);
        return this.http.request("GET", `/customers/${encoded}`);
    }

    // POST /customers/{email}/balance/topup
    async topupBalance(
        email: string,
        payload: TopupBalancePayload
    ): Promise<{ data: BalanceTopup; meta: ResponseMeta }> {
        const encoded = encodeURIComponent(email);
        return this.http.request("POST", `/customers/${encoded}/balance/topup`, { body: payload });
    }
}
