"use client";

import { useState, useMemo } from "react";
import type { AgenticOrder } from "@/lib/agentic-queries";
import {
  type FilterState,
  type FilterRule,
  type FilterPreset,
  type FilterOperator,
  FIELD_META,
  FIELD_KEYS,
  OPERATOR_LABELS,
  extractSuggestions,
  createRule,
  emptyFilter,
  loadPresets,
  savePreset,
  deletePreset,
} from "@/lib/agentic-filters";

interface Props {
  filter: FilterState;
  onFilterChange: (f: FilterState) => void;
  orders: AgenticOrder[];
}

export default function AgenticFilterBar({ filter, onFilterChange, orders }: Props) {
  const [open, setOpen] = useState(false);
  const [presets, setPresets] = useState<FilterPreset[]>(() => loadPresets());

  const suggestions = useMemo(() => extractSuggestions(orders), [orders]);

  const activeCount = filter.rules.filter((r) => r.value.trim() !== "").length;

  function updateRule(id: string, patch: Partial<FilterRule>) {
    onFilterChange({
      ...filter,
      rules: filter.rules.map((r) => {
        if (r.id !== id) return r;
        const updated = { ...r, ...patch };
        // Reset operator if field type changed
        if (patch.field && patch.field !== r.field) {
          const meta = FIELD_META[patch.field];
          if (meta && !meta.operators.includes(updated.operator)) {
            updated.operator = meta.operators[0];
          }
          updated.value = "";
        }
        return updated;
      }),
    });
  }

  function removeRule(id: string) {
    onFilterChange({
      ...filter,
      rules: filter.rules.filter((r) => r.id !== id),
    });
  }

  function handleSave() {
    const name = window.prompt("Preset name:");
    if (!name?.trim()) return;
    savePreset(name.trim(), filter);
    setPresets(loadPresets());
  }

  function handleLoadPreset(preset: FilterPreset) {
    onFilterChange(preset.filter);
  }

  function handleDeletePreset(name: string) {
    deletePreset(name);
    setPresets(loadPresets());
  }

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl mb-6">
      {/* Header bar */}
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm"
      >
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
          <span className="text-gray-300">Filters</span>
          {activeCount > 0 && (
            <span className="text-xs bg-indigo-600/30 text-indigo-300 px-2 py-0.5 rounded-full">
              {activeCount} active
            </span>
          )}
        </div>
        <svg
          className={`w-4 h-4 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none" stroke="currentColor" viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Expanded filter panel */}
      {open && (
        <div className="px-4 pb-4 border-t border-gray-800">
          {/* Toolbar */}
          <div className="flex items-center gap-3 mt-3 mb-3 flex-wrap">
            {/* AND/OR toggle */}
            <div className="flex bg-gray-800 rounded-lg p-0.5 text-xs">
              {(["AND", "OR"] as const).map((c) => (
                <button
                  key={c}
                  onClick={() => onFilterChange({ ...filter, combinator: c })}
                  className={`px-3 py-1 rounded-md transition-colors ${
                    filter.combinator === c
                      ? "bg-indigo-600 text-white"
                      : "text-gray-400 hover:text-white"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <button
              onClick={() => onFilterChange({ ...filter, rules: [...filter.rules, createRule()] })}
              className="text-xs text-indigo-400 hover:text-indigo-300 px-2 py-1 border border-gray-700 rounded-lg"
            >
              + Add Rule
            </button>

            {filter.rules.length > 0 && (
              <button
                onClick={() => onFilterChange(emptyFilter())}
                className="text-xs text-gray-500 hover:text-gray-300 px-2 py-1"
              >
                Clear All
              </button>
            )}

            <div className="flex-1" />

            {/* Presets */}
            {presets.length > 0 && (
              <div className="flex items-center gap-1 flex-wrap">
                {presets.map((p) => (
                  <div key={p.name} className="flex items-center">
                    <button
                      onClick={() => handleLoadPreset(p)}
                      className="text-xs text-gray-400 hover:text-white px-2 py-1 border border-gray-700 rounded-l-lg"
                    >
                      {p.name}
                    </button>
                    <button
                      onClick={() => handleDeletePreset(p.name)}
                      className="text-xs text-gray-600 hover:text-red-400 px-1.5 py-1 border border-l-0 border-gray-700 rounded-r-lg"
                    >
                      x
                    </button>
                  </div>
                ))}
              </div>
            )}

            {activeCount > 0 && (
              <button
                onClick={handleSave}
                className="text-xs text-gray-400 hover:text-white px-2 py-1 border border-gray-700 rounded-lg"
              >
                Save
              </button>
            )}
          </div>

          {/* Rules */}
          {filter.rules.length === 0 && (
            <p className="text-xs text-gray-600 py-2">No rules. Click &quot;+ Add Rule&quot; to start filtering.</p>
          )}

          <div className="space-y-2">
            {filter.rules.map((rule, i) => {
              const meta = FIELD_META[rule.field];
              const fieldSuggestions = suggestions[rule.field] || [];

              return (
                <div key={rule.id} className="flex items-center gap-2 flex-wrap">
                  {/* Connector label */}
                  {i > 0 && (
                    <span className="text-xs text-gray-600 w-8 text-center">
                      {filter.combinator}
                    </span>
                  )}
                  {i === 0 && <span className="w-8" />}

                  {/* NOT toggle */}
                  <button
                    onClick={() => updateRule(rule.id, { negate: !rule.negate })}
                    className={`text-xs px-2 py-1 rounded border transition-colors ${
                      rule.negate
                        ? "bg-red-600/20 border-red-600 text-red-300"
                        : "border-gray-700 text-gray-600 hover:text-gray-300"
                    }`}
                  >
                    NOT
                  </button>

                  {/* Field select */}
                  <select
                    value={rule.field}
                    onChange={(e) => updateRule(rule.id, { field: e.target.value as keyof AgenticOrder })}
                    className="bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-xs text-gray-200"
                  >
                    {FIELD_KEYS.map((k) => (
                      <option key={k} value={k}>{FIELD_META[k].label}</option>
                    ))}
                  </select>

                  {/* Operator select */}
                  <select
                    value={rule.operator}
                    onChange={(e) => updateRule(rule.id, { operator: e.target.value as FilterOperator })}
                    className="bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-xs text-gray-200"
                  >
                    {(meta?.operators || ["equals"]).map((op) => (
                      <option key={op} value={op}>{OPERATOR_LABELS[op]}</option>
                    ))}
                  </select>

                  {/* Value input */}
                  {fieldSuggestions.length > 0 && rule.operator !== "contains" ? (
                    <select
                      value={rule.value}
                      onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                      className="bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-xs text-gray-200 min-w-[120px]"
                    >
                      <option value="">Select...</option>
                      {fieldSuggestions.map((v) => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={meta?.type === "number" ? "number" : "text"}
                      value={rule.value}
                      onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                      placeholder={rule.operator === "in" ? "val1, val2, ..." : "value"}
                      className="bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-xs text-gray-200 min-w-[120px]"
                    />
                  )}

                  {/* Remove */}
                  <button
                    onClick={() => removeRule(rule.id)}
                    className="text-gray-600 hover:text-red-400 text-xs px-1"
                  >
                    x
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Collapsed active filter pills */}
      {!open && activeCount > 0 && (
        <div className="flex gap-1.5 px-4 pb-3 flex-wrap">
          {filter.rules
            .filter((r) => r.value.trim())
            .map((r) => (
              <span key={r.id} className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded-full">
                {r.negate && "NOT "}
                {FIELD_META[r.field]?.label || r.field} {OPERATOR_LABELS[r.operator]} {r.value}
              </span>
            ))}
        </div>
      )}
    </div>
  );
}
