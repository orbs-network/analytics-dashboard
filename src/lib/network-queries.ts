/* eslint-disable @typescript-eslint/no-explicit-any */

const STATUS_URL = process.env.ORBS_STATUS_URL || "https://status.orbs.network";
const ETH_MGMT_URL = "https://0xcore-management-direct.global.ssl.fastly.net/status";
const MATIC_MGMT_URL = "https://0xcore-matic-reader-direct.global.ssl.fastly.net/status";

export interface GuardianRow {
  name: string;
  address: string;
  effectiveStake: number;
  ethStake: number;
  polygonStake: number;
  isCertified: boolean;
  inCommittee: boolean;
  networks: string[];
  ip: string;
  website: string;
}

export interface ChainKPIs {
  totalStaked: number;
  totalDelegatedStake: number;
  activeStakers: number;
  committeeSize: number;
  certifiedCommitteeSize: number;
  standbyCount: number;
  totalRegistered: number;
}

export interface NetworkDashboardData {
  ethereum: ChainKPIs;
  polygon: ChainKPIs;
  combined: ChainKPIs;
  guardians: GuardianRow[];
}

function fromWei18(val: string | number): number {
  if (!val || val === "0") return 0;
  const num = BigInt(val.toString());
  const integer = num / BigInt(1e18);
  const remainder = num % BigInt(1e18);
  return Number(integer) + Number(remainder) / 1e18;
}

/** Fetch per-chain EffectiveStake from management service */
async function fetchChainStakes(url: string): Promise<Record<string, number>> {
  try {
    const res = await fetch(url);
    if (!res.ok) return {};
    const data = await res.json();
    const payload = data.Payload || {};
    const stakeMap: Record<string, number> = {};

    for (const member of [...(payload.CurrentCommittee || []), ...(payload.CurrentCandidates || [])]) {
      const addr = (member.EthAddress || "").toLowerCase();
      if (addr) {
        stakeMap[addr] = member.EffectiveStake || 0;
      }
    }
    return stakeMap;
  } catch {
    return {};
  }
}

export async function getNetworkDashboardData(): Promise<NetworkDashboardData> {
  const [statusRes, ethStakes, maticStakes] = await Promise.all([
    fetch(`${STATUS_URL}/json`),
    fetchChainStakes(ETH_MGMT_URL),
    fetchChainStakes(MATIC_MGMT_URL),
  ]);

  if (!statusRes.ok) throw new Error(`Status page request failed: ${statusRes.status}`);
  const data = await statusRes.json();

  const committeeNodes: Record<string, any> = data.CommitteeNodes || {};
  const standbyNodes: Record<string, any> = data.StandByNodes || {};
  const allNodes: Record<string, any> = data.AllRegisteredNodes || {};

  const posEth = data.PoSData || {};
  const posMatic = data.PoSDataMatic || {};
  const stakedEth = posEth.StakedTokenData || {};
  const stakedMatic = posMatic.StakedTokenData || {};
  const committeeDataEth = posEth.CommitteeData || {};
  const committeeDataMatic = posMatic.CommitteeData || {};
  const generalEth = posEth.GeneralData || {};
  const generalMatic = posMatic.GeneralData || {};

  const committeeAddresses = new Set(Object.keys(committeeNodes).map(a => a.toLowerCase()));

  // Build guardian rows with per-chain stakes
  const guardians: GuardianRow[] = Object.entries(allNodes).map(([addr, g]: [string, any]) => {
    const addrLower = addr.toLowerCase();
    return {
      name: g.Name || addr.slice(0, 10),
      address: addr,
      effectiveStake: g.EffectiveStake || 0,
      ethStake: ethStakes[addrLower] || 0,
      polygonStake: maticStakes[addrLower] || 0,
      isCertified: g.IsCertified || false,
      inCommittee: committeeAddresses.has(addrLower),
      networks: g.Network || [],
      ip: g.Ip || "",
      website: g.Website || "",
    };
  }).sort((a, b) => b.effectiveStake - a.effectiveStake);

  const ethGuardians = guardians.filter(g => g.networks.includes("Ethereum"));
  const maticGuardians = guardians.filter(g => g.networks.includes("Matic"));

  const ethereum: ChainKPIs = {
    totalStaked: fromWei18(stakedEth.StakedTokens || "0"),
    totalDelegatedStake: fromWei18(generalEth.TotalDelegatedStake || "0"),
    activeStakers: stakedEth.NumberOfActiveStakers || 0,
    committeeSize: committeeDataEth.CommitteeSize || 0,
    certifiedCommitteeSize: committeeDataEth.CertifiedComitteeSize || 0,
    standbyCount: ethGuardians.filter(g => !g.inCommittee).length,
    totalRegistered: ethGuardians.length,
  };

  const polygon: ChainKPIs = {
    totalStaked: fromWei18(stakedMatic.StakedTokens || "0"),
    totalDelegatedStake: fromWei18(generalMatic.TotalDelegatedStake || "0"),
    activeStakers: stakedMatic.NumberOfActiveStakers || 0,
    committeeSize: committeeDataMatic.CommitteeSize || 0,
    certifiedCommitteeSize: committeeDataMatic.CertifiedComitteeSize || 0,
    standbyCount: maticGuardians.filter(g => !g.inCommittee).length,
    totalRegistered: maticGuardians.length,
  };

  const combined: ChainKPIs = {
    totalStaked: ethereum.totalStaked + polygon.totalStaked,
    totalDelegatedStake: ethereum.totalDelegatedStake + polygon.totalDelegatedStake,
    activeStakers: ethereum.activeStakers + polygon.activeStakers,
    committeeSize: Object.keys(committeeNodes).length,
    certifiedCommitteeSize: ethereum.certifiedCommitteeSize,
    standbyCount: Object.keys(standbyNodes).length,
    totalRegistered: Object.keys(allNodes).length,
  };

  return { ethereum, polygon, combined, guardians };
}
