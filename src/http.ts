
import { APIError } from "./errors"
import type {
    ClientOptions,
    FetchLike,
    QueryParams,
    ResponseMeta,
    SelliumEnvelope,
} from "./types"
import { DEFAULT_BASE_URL, buildQuery, parseRateLimit } from "./types"
import { VERSION } from "./version"

export class HTTPClient {
    private readonly baseUrl: string
    private readonly apiKey: string
    public readonly storeId: string
    private readonly userAgent: string
    private readonly timeoutMs: number

    private readonly fetchImpl: FetchLike

    constructor(opts: ClientOptions) {
        this.baseUrl = (opts.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "")
        this.apiKey = opts.apiKey
        this.storeId = opts.storeId
        this.userAgent = opts.userAgent ?? `@sellium/sdk/${VERSION}`
        this.timeoutMs = opts.timeoutMs ?? 30_000

        const f =
            opts.fetch ??
            (globalThis.fetch ? globalThis.fetch.bind(globalThis) : undefined)

        if (!f) {
            throw new Error(
                "No fetch implementation found. Provide `fetch` in ClientOptions or use Node 18+."
            )
        }

        this.fetchImpl = f
    }

    async request<T = any>(
        method: string,
        path: string,
        opts?: { query?: QueryParams; body?: any }
    ): Promise<{ data: T; meta: ResponseMeta }> {
        const url = `${this.baseUrl}${path}${buildQuery(opts?.query)}`

        const headers: Record<string, string> = {
            "X-API-Key": this.apiKey,
            "X-Store-ID": this.storeId,
            Accept: "application/json",
            "User-Agent": this.userAgent,
        }

        let body: string | undefined
        if (opts?.body !== undefined) {
            headers["Content-Type"] = "application/json"
            body = JSON.stringify(opts.body)
        }

        const controller = new AbortController()
        const t = setTimeout(() => controller.abort(), this.timeoutMs)

        let resp: Response
        let text: string
        try {
            resp = await this.fetchImpl(url, {
                method,
                headers,
                body,
                signal: controller.signal,
            })
            // Read inside the timeout: a server can send headers and then stall.
            text = await resp.text()
        } catch (e: any) {
            throw new APIError(0, "NETWORK_ERROR", e?.message ?? "Network error", e)
        } finally {
            clearTimeout(t)
        }

        const meta: ResponseMeta = {
            status: resp.status,
            headers: resp.headers,
            rateLimit: parseRateLimit(resp.headers),
        }

        if (!text) {
            if (resp.ok) return { data: {} as T, meta }
            throw new APIError(resp.status, "HTTP_ERROR", `HTTP ${resp.status}`, {
                status: resp.status,
            })
        }

        let json: any
        try {
            json = JSON.parse(text)
        } catch {
            if (resp.ok) return { data: ({ raw: text } as any) as T, meta }
            throw new APIError(resp.status, "HTTP_ERROR", `HTTP ${resp.status}`, text)
        }

        if (json && typeof json === "object" && "success" in json) {
            const env = json as SelliumEnvelope
            if ((env as any).success === true) {
                return { data: (env as any).data as T, meta }
            }

            const err = (env as any).error ?? {}
            const { code, message, ...details } = err
            throw new APIError(
                resp.status,
                String(code ?? "API_ERROR"),
                String(message ?? "Request failed"),
                json,
                { details, retryAfterSec: retryAfter(resp.headers, details.retryAfter) }
            )
        }

        if (resp.ok) return { data: json as T, meta }
        throw new APIError(resp.status, "HTTP_ERROR", `HTTP ${resp.status}`, json)
    }
}

function retryAfter(headers: Headers, fromBody: unknown): number | undefined {
    const raw = headers.get("Retry-After") ?? fromBody
    if (raw === undefined || raw === null || raw === "") return undefined
    const n = Number(raw)
    return Number.isFinite(n) ? n : undefined
}
