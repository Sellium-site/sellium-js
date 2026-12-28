export class APIError extends Error {
    /** HTTP status, or 0 when the request never got a response. */
    public readonly status: number;
    /**
     * `UNAUTHORIZED`, `FORBIDDEN` or `INSUFFICIENT_STOCK` where the API names the
     * problem, otherwise the HTTP status as a string (`"400"`, `"404"`, `"429"`).
     */
    public readonly code: string;
    public readonly raw?: unknown;
    /** Extra fields the API sent with the error, for example `missing_fields` or `valid_values`. */
    public readonly details: Record<string, any>;
    /** Seconds to wait before trying again. Set on a 429. */
    public readonly retryAfterSec?: number;

    constructor(
        status: number,
        code: string,
        message: string,
        raw?: unknown,
        extra?: { details?: Record<string, any>; retryAfterSec?: number }
    ) {
        super(message);
        this.name = "APIError";
        this.status = status;
        this.code = code;
        this.raw = raw;
        this.details = extra?.details ?? {};
        this.retryAfterSec = extra?.retryAfterSec;
    }
}
