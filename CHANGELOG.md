# Changelog

## 0.2.0 (2026-12-28)

### Added

- `POST /checkout`: `client.checkout.create()`.
- `POST /customers/{email}/balance/topup`: `client.customers.topupBalance()`.
- Webhook signature verification: `verifyWebhookSignature()`. It accepts both store event webhooks and dynamic delivery calls.
- `APIError.details` (extra fields such as `missing_fields`) and `APIError.retryAfterSec` on a 429.
- `baseUrl` is optional and defaults to `https://sellium.site/api/v1`.
- Tests: `npm test`.

### Fixed

- The README installed and imported `@sellium-site/sdk`, which does not exist. The package is `@sellium/sdk`.
- `timeoutMs` now also covers reading the response body, and a failure there is an `APIError` like any other network failure.
- IDs are URL-encoded in paths.
- CommonJS users get matching type definitions (`index.d.cts`).
- `rateLimit.resetSec` is documented as what it is: a Unix timestamp in seconds.
