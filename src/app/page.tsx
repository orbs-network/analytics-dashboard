import Link from "next/link";

const PRODUCTS = [
  {
    name: "Advanced Orders",
    description: "dTWAP / dLIMIT / dSLTP — Smart order execution on DEXs",
    href: "/twap",
    ready: true,
  },
  {
    name: "Liquidity Hub",
    description: "Aggregated liquidity routing — optimal execution across sources",
    href: "/liquidity-hub",
    ready: true,
  },
  {
    name: "Perpetual Hub",
    description: "On-chain perpetuals trading infrastructure",
    href: "/perpetual-hub",
    ready: true,
  },
  {
    name: "Orbs Agentic",
    description: "DeFi agent execution layer",
    href: "/agentic",
    ready: true,
  },
  {
    name: "Network / L3",
    description: "ORBS staking, guardians, committee, and L3 transactions",
    href: "/network",
    ready: true,
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-12 pt-8">
          <h1 className="text-3xl font-bold mb-2">Orbs Analytics Dashboard</h1>
          <p className="text-gray-400">
            Protocol-wide usage metrics across all Orbs products
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PRODUCTS.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              className={`block bg-gray-900 border rounded-xl p-6 transition-colors ${
                p.ready
                  ? "border-gray-700 hover:border-indigo-500/50 hover:bg-gray-800/50"
                  : "border-gray-800 opacity-50 pointer-events-none"
              }`}
            >
              <div className="mb-2">
                <h2 className="text-lg font-semibold">{p.name}</h2>
              </div>
              <p className="text-sm text-gray-400">{p.description}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
