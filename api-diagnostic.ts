import { fetchMarketPulse } from "./lib/sources/marketData";

async function test() {
  const pulse = await fetchMarketPulse();
  console.log(JSON.stringify(pulse, null, 2));
}

test().catch(console.error);
