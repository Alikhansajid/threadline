"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { Search, X, Check, Plus, Trash2, ChevronDown, Coins, Sparkles, Globe } from "lucide-react";
import {
  CurrencyOption,
  POPULAR_CURRENCIES,
  ALL_BUILTIN_CURRENCIES,
  getStoredCustomCurrencies,
  saveStoredCustomCurrency,
  deleteStoredCustomCurrency,
  findCurrency,
} from "@/lib/currencies";

interface CurrencySelectProps {
  value: string;
  onChange: (currencyCode: string) => void;
  className?: string;
  disabled?: boolean;
}

export default function CurrencySelect({
  value,
  onChange,
  className = "",
  disabled = false,
}: CurrencySelectProps) {
  const [isOpen, changeOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [customCurrencies, setCustomCurrencies] = useState<CurrencyOption[]>(getStoredCustomCurrencies);
  const [activeTab, setActiveTab] = useState<"all" | "popular" | "custom">("all");

  // Custom currency inline creation modal/mode
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [newCustomCode, setNewCustomCode] = useState("");
  const [newCustomSymbol, setNewCustomSymbol] = useState("");
  const [newCustomName, setNewCustomName] = useState("");
  const [customError, setCustomError] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const setIsOpen = (open: boolean) => {
    changeOpen(open);
    if (open) setCustomCurrencies(getStoredCustomCurrencies());
    else {
      setSearchQuery("");
      setDebouncedQuery("");
      setShowAddCustom(false);
      setCustomError("");
    }
  };

  // Debouncing search query (180ms delay for ultra-smooth responsiveness)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 180);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => searchInputRef.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, [isOpen]);

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Handle Escape key
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // Currently selected currency details
  const selectedCurrency = useMemo(() => {
    return findCurrency(value, customCurrencies);
  }, [value, customCurrencies]);

  // Combine built-in currencies with custom currencies
  const allAvailableCurrencies = useMemo(() => {
    const customCodes = new Set(customCurrencies.map((c) => c.code));
    const nonDuplicatedBuiltin = ALL_BUILTIN_CURRENCIES.filter(
      (c) => !customCodes.has(c.code)
    );
    return [...customCurrencies, ...nonDuplicatedBuiltin];
  }, [customCurrencies]);

  // Filtered currencies based on debounced search
  const filteredCurrencies = useMemo(() => {
    const query = debouncedQuery.toLowerCase();
    if (!query) return allAvailableCurrencies;

    return allAvailableCurrencies.filter((c) => {
      const matchCode = c.code.toLowerCase().includes(query);
      const matchName = c.name.toLowerCase().includes(query);
      const matchSymbol = c.symbol.toLowerCase().includes(query);
      const matchCountry = c.country?.toLowerCase().includes(query);
      return matchCode || matchName || matchSymbol || matchCountry;
    });
  }, [allAvailableCurrencies, debouncedQuery]);

  // Tab filtering when search is empty
  const displayedCurrencies = useMemo(() => {
    if (debouncedQuery) {
      return filteredCurrencies;
    }
    if (activeTab === "popular") {
      return POPULAR_CURRENCIES;
    }
    if (activeTab === "custom") {
      return customCurrencies;
    }
    return allAvailableCurrencies;
  }, [debouncedQuery, filteredCurrencies, activeTab, customCurrencies, allAvailableCurrencies]);

  // Check if current search query already exists as an exact currency code
  const exactCodeMatch = useMemo(() => {
    if (!debouncedQuery) return true;
    const q = debouncedQuery.toUpperCase();
    return allAvailableCurrencies.some((c) => c.code === q);
  }, [debouncedQuery, allAvailableCurrencies]);

  const handleSelect = (code: string) => {
    onChange(code);
    setIsOpen(false);
  };

  // Add custom currency handler
  const handleSaveCustom = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCode = newCustomCode.trim().toUpperCase();

    if (!cleanCode) {
      setCustomError("Currency code is required (e.g. KWD, AED)");
      return;
    }
    if (cleanCode.length > 8) {
      setCustomError("Currency code must be 8 characters or fewer");
      return;
    }

    const updated = saveStoredCustomCurrency({
      code: cleanCode,
      symbol: newCustomSymbol.trim() || cleanCode,
      name: newCustomName.trim() || `${cleanCode} Currency`,
    });

    setCustomCurrencies(updated);
    onChange(cleanCode);
    setNewCustomCode("");
    setNewCustomSymbol("");
    setNewCustomName("");
    setCustomError("");
    setShowAddCustom(false);
    setIsOpen(false);
  };

  // Quick-create from search query
  const handleQuickCreate = () => {
    const cleanCode = debouncedQuery.trim().toUpperCase();
    if (!cleanCode) return;
    const updated = saveStoredCustomCurrency({
      code: cleanCode,
      symbol: cleanCode,
      name: `${cleanCode} (Custom)`,
    });
    setCustomCurrencies(updated);
    onChange(cleanCode);
    setSearchQuery("");
    setDebouncedQuery("");
    setIsOpen(false);
  };

  // Delete custom currency
  const handleDeleteCustom = (code: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = deleteStoredCustomCurrency(code);
    setCustomCurrencies(updated);
    if (value === code) {
      onChange("USD");
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Refined Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 bg-white hover:bg-slate-50/80 active:bg-slate-100 border transition-all duration-150 rounded-xl text-left shadow-2xs group focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${
          isOpen
            ? "border-emerald-500 ring-2 ring-emerald-500/20"
            : "border-slate-200 hover:border-slate-300"
        } ${disabled ? "opacity-60 cursor-not-allowed bg-slate-50" : "cursor-pointer"}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-100 font-bold text-sm shrink-0 shadow-2xs">
            {selectedCurrency.flag || selectedCurrency.symbol || <Coins className="h-4 w-4 text-emerald-600" />}
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-900 text-sm tracking-tight">
                {selectedCurrency.code}
              </span>
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-mono font-semibold">
                {selectedCurrency.symbol}
              </span>
              {selectedCurrency.isCustom && (
                <span className="px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold border border-indigo-200">
                  Custom
                </span>
              )}
            </div>
            <span className="text-xs text-slate-500 truncate max-w-[200px] sm:max-w-[260px]">
              {selectedCurrency.name}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 text-slate-400 group-hover:text-slate-600 transition-colors">
          <span className="text-[11px] text-slate-400 font-medium hidden sm:inline-block">Change</span>
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${
              isOpen ? "rotate-180 text-emerald-600" : ""
            }`}
          />
        </div>
      </button>

      {/* Modern Refined Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl border border-slate-200 shadow-2xl shadow-slate-900/15 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {/* Search Header */}
          <div className="p-3 border-b border-slate-100 bg-slate-50/70 space-y-2">
            <div className="relative flex items-center">
              <Search className="absolute left-3 h-4 w-4 text-slate-400 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search currency (e.g. USD, EUR, PKR, Rupee, ¥)..."
                className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all shadow-2xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setDebouncedQuery("");
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2.5 p-0.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Quick Filter Tabs (when not searching) */}
            {!debouncedQuery && (
              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-1 p-0.5 bg-slate-200/60 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setActiveTab("all")}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                      activeTab === "all"
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    All ({allAvailableCurrencies.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("popular")}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                      activeTab === "popular"
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Popular ({POPULAR_CURRENCIES.length})
                  </button>
                  {customCurrencies.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("custom")}
                      className={`px-2.5 py-1 rounded-md font-semibold transition-all flex items-center gap-1 ${
                        activeTab === "custom"
                          ? "bg-white text-indigo-700 shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <span>Custom</span>
                      <span className="px-1 py-0.2 rounded-full bg-indigo-100 text-indigo-800 text-[9px] font-bold">
                        {customCurrencies.length}
                      </span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowAddCustom((prev) => !prev);
                    if (!showAddCustom && debouncedQuery) {
                      setNewCustomCode(debouncedQuery.toUpperCase());
                    }
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 hover:underline px-1 py-0.5"
                >
                  <Plus className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{showAddCustom ? "Cancel Custom" : "+ Custom Currency"}</span>
                </button>
              </div>
            )}
          </div>

          {/* Inline Custom Currency Creation Box */}
          {showAddCustom && (
            <div className="p-3 bg-emerald-50/50 border-b border-emerald-100 animate-in fade-in duration-150">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-xs font-bold text-emerald-950">Add Custom Currency</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddCustom(false)}
                  className="p-1 hover:bg-emerald-100 rounded-lg text-emerald-700 text-xs"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <form onSubmit={handleSaveCustom} className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 uppercase">
                      Code * (e.g. KWD)
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      placeholder="e.g. KWD"
                      value={newCustomCode}
                      onChange={(e) => {
                        setNewCustomCode(e.target.value.toUpperCase());
                        setCustomError("");
                      }}
                      className="w-full mt-0.5 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 uppercase font-mono"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 uppercase">
                      Symbol (e.g. KD)
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      placeholder="e.g. KD or د.ك"
                      value={newCustomSymbol}
                      onChange={(e) => setNewCustomSymbol(e.target.value)}
                      className="w-full mt-0.5 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-600 uppercase">
                    Currency Name (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Kuwaiti Dinar"
                    value={newCustomName}
                    onChange={(e) => setNewCustomName(e.target.value)}
                    className="w-full mt-0.5 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {customError && (
                  <p className="text-[11px] font-semibold text-rose-600">{customError}</p>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAddCustom(false)}
                    className="px-2.5 py-1 text-xs text-slate-600 hover:text-slate-800 font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors shadow-2xs flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="h-3 w-3" />
                    <span>Save &amp; Select</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Quick Add Banner when searching for a code not in the list */}
          {debouncedQuery && !exactCodeMatch && (
            <div className="p-2.5 bg-emerald-50/80 border-b border-emerald-100 flex items-center justify-between gap-2">
              <div className="text-xs text-emerald-900">
                <span className="font-semibold">Add &quot;{debouncedQuery.toUpperCase()}&quot;</span> as a custom currency?
              </div>
              <button
                type="button"
                onClick={handleQuickCreate}
                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors shrink-0 shadow-2xs flex items-center gap-1"
              >
                <Plus className="h-3 w-3" />
                <span>+ Add &amp; Select</span>
              </button>
            </div>
          )}

          {/* Currency List */}
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 overscroll-contain">
            {displayedCurrencies.length === 0 ? (
              <div className="py-8 px-4 text-center">
                <Globe className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-700">
                  No currencies match &quot;{debouncedQuery}&quot;
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  You can add it as a new custom currency instantly.
                </p>
                <button
                  type="button"
                  onClick={handleQuickCreate}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create &quot;{debouncedQuery.toUpperCase()}&quot;</span>
                </button>
              </div>
            ) : (
              displayedCurrencies.map((item) => {
                const isSelected = item.code === value;
                return (
                  <div
                    key={item.code}
                    onClick={() => handleSelect(item.code)}
                    className={`flex items-center justify-between px-3.5 py-2.5 cursor-pointer transition-colors group ${
                      isSelected
                        ? "bg-emerald-50/70 text-emerald-950 font-medium"
                        : "hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-base leading-none shrink-0 w-6 text-center select-none">
                        {item.flag || "🌐"}
                      </span>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-xs font-bold font-mono tracking-wide ${
                              isSelected ? "text-emerald-900" : "text-slate-900"
                            }`}
                          >
                            {item.code}
                          </span>
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 text-[10px] font-mono font-bold">
                            {item.symbol}
                          </span>
                          {item.isCustom && (
                            <span className="px-1 py-0.2 rounded bg-indigo-50 text-indigo-700 text-[9px] font-semibold border border-indigo-200">
                              Custom
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 truncate max-w-[220px] sm:max-w-[280px]">
                          {item.name}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.isCustom && (
                        <button
                          type="button"
                          onClick={(e) => handleDeleteCustom(item.code, e)}
                          title="Delete custom currency"
                          className="p-1 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-md transition-colors opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {isSelected ? (
                        <div className="w-5 h-5 rounded-full bg-emerald-600 flex items-center justify-center text-white">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </div>
                      ) : (
                        <span className="text-[11px] font-mono text-slate-300 group-hover:text-slate-400">
                          {item.symbol}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Dropdown Footer */}
          <div className="p-2 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              {displayedCurrencies.length}{" "}
              {displayedCurrencies.length === 1 ? "currency" : "currencies"} shown
            </span>
            {!showAddCustom && (
              <button
                type="button"
                onClick={() => setShowAddCustom(true)}
                className="text-emerald-700 hover:text-emerald-800 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>Add Custom Currency</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
