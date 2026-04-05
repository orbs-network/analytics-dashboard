const SUBGRAPH_URLS: Record<string, string> = {
  base: process.env.SUBGRAPH_URL_BASE || "https://api.goldsky.com/api/public/project_cmb80dssofzo901uwaauw0rh7/subgraphs/intentx-base-analytics-083/idan-test-2/gn",
  bsc: process.env.SUBGRAPH_URL_BSC || "https://api.goldsky.com/api/public/project_cmb80dssofzo901uwaauw0rh7/subgraphs/intentx-bsc-analytics-083/0.1.3/gn",
  arbitrum: process.env.SUBGRAPH_URL_ARBITRUM || "https://api.goldsky.com/api/public/project_cmb80dssofzo901uwaauw0rh7/subgraphs/arbitrum-analytics/0.0.1/gn",
  bera: process.env.SUBGRAPH_URL_BERA || "https://api.goldsky.com/api/public/project_cmb80dssofzo901uwaauw0rh7/subgraphs/bera-analytics/0.0.1/gn",
};

export const SUPPORTED_CHAINS = Object.keys(SUBGRAPH_URLS);

// accountSource address → human-readable DEX name (across all chains)
const ACCOUNT_SOURCE_NAMES: Record<string, string> = {
  // Base
  "0x8ab178c07184ffd44f0adff4ea2ce6cfc33f3b86": "IntentX",
  "0xc6ecf3ab3d09ba6f1565ad6e139b5d3ba30bb774": "Befi",
  "0x921dd892d67aed3d492f9ad77b30b60160b53fe1": "Privex",
  "0x0b4779a37c5e6cd7060cc265105ff44a03b47b26": "QuickSwap",
  "0xe43166ce17d3511b09438a359daa53513225101d": "Pear",
  // BSC
  "0x650a2d6c263a93cff5edd41f836ce832f05a1cf3": "Thena",
  // Arbitrum
  "0xb27691603361c87af0f02dbd88ff569207810346": "Gryps",
  // Bera
  "0xbb1ad4e9430eb87516774e0079b1529e079a0596": "Bulla",
};

export function getEndpointName(accountSource: string): string {
  return ACCOUNT_SOURCE_NAMES[accountSource.toLowerCase()] || accountSource.slice(0, 10);
}

export async function querySubgraph(chain: string, query: string): Promise<any> {
  const url = SUBGRAPH_URLS[chain];
  if (!url) throw new Error(`No subgraph URL for chain: ${chain}`);

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });

  if (!res.ok) throw new Error(`Subgraph request failed: ${res.status}`);
  const json = await res.json();
  if (json.errors) throw new Error(json.errors[0].message);
  return json.data;
}

// Convert 18-decimal BigInt string to number
export function fromWei(val: string): number {
  if (!val || val === "0") return 0;
  const num = BigInt(val);
  const integer = num / BigInt(1e18);
  const remainder = num % BigInt(1e18);
  return Number(integer) + Number(remainder) / 1e18;
}
