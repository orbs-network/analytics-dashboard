import type { AgenticOrder, AgenticKPIs } from "./agentic-queries";

// ---------- Types ----------

export type FilterOperator = "equals" | "contains" | "gt" | "lt" | "gte" | "lte" | "in";

export interface FilterRule {
  id: string;
  field: keyof AgenticOrder;
  operator: FilterOperator;
  value: string;
  negate: boolean;
}

export type FilterCombinator = "AND" | "OR";

export interface FilterState {
  combinator: FilterCombinator;
  rules: FilterRule[];
}

export interface FilterPreset {
  name: string;
  filter: FilterState;
}

// ---------- Field metadata ----------

interface FieldMeta {
  label: string;
  type: "string" | "number";
  operators: FilterOperator[];
  hasSuggestions: boolean;
}

export const FIELD_META: Record<string, FieldMeta> = {
  orderType:       { label: "Order Type",     type: "string", operators: ["equals", "in", "contains"],                hasSuggestions: true },
  orderStatus:     { label: "Status",         type: "string", operators: ["equals", "in"],                            hasSuggestions: true },
  finalState:      { label: "Final State",    type: "string", operators: ["equals", "in"],                            hasSuggestions: true },
  chainName:       { label: "Chain",          type: "string", operators: ["equals", "in"],                            hasSuggestions: true },
  totalUSD:        { label: "Volume (USD)",   type: "number", operators: ["equals", "gt", "gte", "lt", "lte"],        hasSuggestions: false },
  description:     { label: "Description",    type: "string", operators: ["equals", "contains"],                      hasSuggestions: false },
  inputToken:      { label: "Input Token",    type: "string", operators: ["equals", "contains"],                      hasSuggestions: true },
  outputToken:     { label: "Output Token",   type: "string", operators: ["equals", "contains"],                      hasSuggestions: true },
  orderHash:       { label: "Order Hash",     type: "string", operators: ["equals", "contains"],                      hasSuggestions: false },
  chunksCompleted: { label: "Chunks Done",    type: "number", operators: ["equals", "gt", "lt", "gte", "lte"],        hasSuggestions: false },
  chunksTotal:     { label: "Chunks Total",   type: "number", operators: ["equals", "gt", "lt", "gte", "lte"],        hasSuggestions: false },
};

export const FIELD_KEYS = Object.keys(FIELD_META) as (keyof AgenticOrder)[];

export const OPERATOR_LABELS: Record<FilterOperator, string> = {
  equals: "is",
  contains: "contains",
  gt: ">",
  lt: "<",
  gte: ">=",
  lte: "<=",
  in: "in",
};

// ---------- Suggestions ----------

export function extractSuggestions(orders: AgenticOrder[]): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const [key, meta] of Object.entries(FIELD_META)) {
    if (!meta.hasSuggestions) continue;
    const values = new Set<string>();
    for (const o of orders) {
      const v = String((o as unknown as Record<string, unknown>)[key] || "");
      if (v) values.add(v);
    }
    result[key] = Array.from(values).sort();
  }
  return result;
}

// ---------- Evaluation ----------

function evaluateRule(order: AgenticOrder, rule: FilterRule): boolean {
  const raw = (order as unknown as Record<string, unknown>)[rule.field];
  const meta = FIELD_META[rule.field];
  if (!meta) return true;

  const val = rule.value.trim();
  if (!val) return true; // empty value = skip rule

  let result: boolean;

  if (meta.type === "number") {
    const orderNum = Number(raw) || 0;
    const ruleNum = Number(val) || 0;
    switch (rule.operator) {
      case "equals": result = orderNum === ruleNum; break;
      case "gt":     result = orderNum > ruleNum; break;
      case "lt":     result = orderNum < ruleNum; break;
      case "gte":    result = orderNum >= ruleNum; break;
      case "lte":    result = orderNum <= ruleNum; break;
      default:       result = true;
    }
  } else {
    const orderStr = String(raw || "").toLowerCase();
    const ruleStr = val.toLowerCase();
    switch (rule.operator) {
      case "equals":   result = orderStr === ruleStr; break;
      case "contains": result = orderStr.includes(ruleStr); break;
      case "in":       result = ruleStr.split(",").map(s => s.trim()).includes(orderStr); break;
      default:         result = true;
    }
  }

  return rule.negate ? !result : result;
}

export function applyFilters(orders: AgenticOrder[], filter: FilterState): AgenticOrder[] {
  const activeRules = filter.rules.filter(r => r.value.trim() !== "");
  if (activeRules.length === 0) return orders;

  return orders.filter((order) => {
    const results = activeRules.map(r => evaluateRule(order, r));
    return filter.combinator === "AND"
      ? results.every(Boolean)
      : results.some(Boolean);
  });
}

// ---------- KPI recomputation ----------

export function computeFilteredKPIs(orders: AgenticOrder[], original: AgenticKPIs): AgenticKPIs {
  const completedOrders = orders.filter(o => o.orderStatus === "completed").length;
  return {
    totalOrders: orders.length,
    completedOrders,
    pendingOrders: orders.length - completedOrders,
    totalVolumeUSD: orders.reduce((sum, o) => sum + o.totalUSD, 0),
    totalEvents: original.totalEvents,
    uniqueWallets: original.uniqueWallets,
  };
}

// ---------- Presets (localStorage) ----------

const STORAGE_KEY = "agentic-filter-presets";

export function loadPresets(): FilterPreset[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function savePreset(name: string, filter: FilterState): void {
  const presets = loadPresets().filter(p => p.name !== name);
  presets.push({ name, filter });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
}

export function deletePreset(name: string): void {
  const presets = loadPresets().filter(p => p.name !== name);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
}

// ---------- Helpers ----------

export function createRule(): FilterRule {
  return {
    id: Math.random().toString(36).slice(2),
    field: "chainName",
    operator: "equals",
    value: "",
    negate: false,
  };
}

export function emptyFilter(): FilterState {
  return { combinator: "AND", rules: [] };
}
