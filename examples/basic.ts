import { SelliumClient } from "../src/index"

const client = new SelliumClient({
    apiKey: "YOUR_API_KEY",
    storeId: "YOUR_STORE_ID"
});

async function main() {
    const { data, meta } = await client.products.list({ page: 1, limit: 20 });
    console.log("Products:", data.products.length);
    if (meta.rateLimit) console.log("Rate remaining:", meta.rateLimit.remaining);
}

main().catch(console.error);
