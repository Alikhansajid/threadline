export interface CurrencyOption {
  code: string;
  name: string;
  symbol: string;
  flag?: string;
  country?: string;
  isPopular?: boolean;
  isCustom?: boolean;
}

export const POPULAR_CURRENCIES: CurrencyOption[] = [
  { code: "USD", name: "US Dollar", symbol: "$", flag: "🇺🇸", country: "United States", isPopular: true },
  { code: "EUR", name: "Euro", symbol: "€", flag: "🇪🇺", country: "European Union", isPopular: true },
  { code: "GBP", name: "British Pound", symbol: "£", flag: "🇬🇧", country: "United Kingdom", isPopular: true },
  { code: "CAD", name: "Canadian Dollar", symbol: "C$", flag: "🇨🇦", country: "Canada", isPopular: true },
  { code: "AUD", name: "Australian Dollar", symbol: "A$", flag: "🇦🇺", country: "Australia", isPopular: true },
  { code: "PKR", name: "Pakistani Rupee", symbol: "₨", flag: "🇵🇰", country: "Pakistan", isPopular: true },
  { code: "INR", name: "Indian Rupee", symbol: "₹", flag: "🇮🇳", country: "India", isPopular: true },
  { code: "AED", name: "UAE Dirham", symbol: "AED", flag: "🇦🇪", country: "United Arab Emirates", isPopular: true },
  { code: "SAR", name: "Saudi Riyal", symbol: "SAR", flag: "🇸🇦", country: "Saudi Arabia", isPopular: true },
  { code: "CNY", name: "Chinese Yuan", symbol: "¥", flag: "🇨🇳", country: "China", isPopular: true },
  { code: "JPY", name: "Japanese Yen", symbol: "¥", flag: "🇯🇵", country: "Japan", isPopular: true },
  { code: "BDT", name: "Bangladeshi Taka", symbol: "৳", flag: "🇧🇩", country: "Bangladesh", isPopular: true },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF", flag: "🇨🇭", country: "Switzerland", isPopular: true },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$", flag: "🇸🇬", country: "Singapore", isPopular: true },
];

export const OTHER_CURRENCIES: CurrencyOption[] = [
  { code: "HKD", name: "Hong Kong Dollar", symbol: "HK$", flag: "🇭🇰", country: "Hong Kong" },
  { code: "NZD", name: "New Zealand Dollar", symbol: "NZ$", flag: "🇳🇿", country: "New Zealand" },
  { code: "TRY", name: "Turkish Lira", symbol: "₺", flag: "🇹🇷", country: "Turkey" },
  { code: "ZAR", name: "South African Rand", symbol: "R", flag: "🇿🇦", country: "South Africa" },
  { code: "BRL", name: "Brazilian Real", symbol: "R$", flag: "🇧🇷", country: "Brazil" },
  { code: "MXN", name: "Mexican Peso", symbol: "Mex$", flag: "🇲🇽", country: "Mexico" },
  { code: "QAR", name: "Qatari Riyal", symbol: "QAR", flag: "🇶🇦", country: "Qatar" },
  { code: "KWD", name: "Kuwaiti Dinar", symbol: "KWD", flag: "🇰🇼", country: "Kuwait" },
  { code: "OMR", name: "Omani Rial", symbol: "OMR", flag: "🇴🇲", country: "Oman" },
  { code: "BHD", name: "Bahraini Dinar", symbol: "BHD", flag: "🇧🇭", country: "Bahrain" },
  { code: "MYR", name: "Malaysian Ringgit", symbol: "RM", flag: "🇲🇾", country: "Malaysia" },
  { code: "IDR", name: "Indonesian Rupiah", symbol: "Rp", flag: "🇮🇩", country: "Indonesia" },
  { code: "THB", name: "Thai Baht", symbol: "฿", flag: "🇹🇭", country: "Thailand" },
  { code: "VND", name: "Vietnamese Dong", symbol: "₫", flag: "🇻🇳", country: "Vietnam" },
  { code: "PHP", name: "Philippine Peso", symbol: "₱", flag: "🇵🇭", country: "Philippines" },
  { code: "KRW", name: "South Korean Won", symbol: "₩", flag: "🇰🇷", country: "South Korea" },
  { code: "LKR", name: "Sri Lankan Rupee", symbol: "Rs", flag: "🇱🇰", country: "Sri Lanka" },
  { code: "EGP", name: "Egyptian Pound", symbol: "E£", flag: "🇪🇬", country: "Egypt" },
  { code: "NGN", name: "Nigerian Naira", symbol: "₦", flag: "🇳🇬", country: "Nigeria" },
  { code: "KES", name: "Kenyan Shilling", symbol: "KSh", flag: "🇰🇪", country: "Kenya" },
  { code: "SEK", name: "Swedish Krona", symbol: "kr", flag: "🇸🇪", country: "Sweden" },
  { code: "NOK", name: "Norwegian Krone", symbol: "kr", flag: "🇳🇴", country: "Norway" },
  { code: "DKK", name: "Danish Krone", symbol: "kr", flag: "🇩🇰", country: "Denmark" },
  { code: "PLN", name: "Polish Zloty", symbol: "zł", flag: "🇵🇱", country: "Poland" },
  { code: "CZK", name: "Czech Koruna", symbol: "Kč", flag: "🇨🇿", country: "Czech Republic" },
  { code: "HUF", name: "Hungarian Forint", symbol: "Ft", flag: "🇭🇺", country: "Hungary" },
  { code: "ILS", name: "Israeli New Shekel", symbol: "₪", flag: "🇮🇱", country: "Israel" },
  { code: "CLP", name: "Chilean Peso", symbol: "CLP$", flag: "🇨🇱", country: "Chile" },
  { code: "COP", name: "Colombian Peso", symbol: "COL$", flag: "🇨🇴", country: "Colombia" },
  { code: "PEN", name: "Peruvian Sol", symbol: "S/", flag: "🇵🇪", country: "Peru" },
  { code: "TWD", name: "New Taiwan Dollar", symbol: "NT$", flag: "🇹🇼", country: "Taiwan" },
  { code: "MAD", name: "Moroccan Dirham", symbol: "MAD", flag: "🇲🇦", country: "Morocco" },
  { code: "JOD", name: "Jordanian Dinar", symbol: "JOD", flag: "🇯🇴", country: "Jordan" },
];

export const ALL_BUILTIN_CURRENCIES: CurrencyOption[] = [
  ...POPULAR_CURRENCIES,
  ...OTHER_CURRENCIES,
];

const LOCAL_STORAGE_KEY = "threadline_custom_currencies";

export function getStoredCustomCurrencies(): CurrencyOption[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => ({
        code: String(item.code || "").toUpperCase().trim(),
        name: String(item.name || item.code || "Custom Currency"),
        symbol: String(item.symbol || item.code || "$"),
        flag: item.flag || "🌐",
        country: item.country || "Custom",
        isCustom: true,
      }));
    }
  } catch (err) {
    console.error("Failed to parse custom currencies from localStorage:", err);
  }
  return [];
}

export function saveStoredCustomCurrency(currency: {
  code: string;
  name?: string;
  symbol?: string;
  flag?: string;
}): CurrencyOption[] {
  if (typeof window === "undefined") return [];
  const cleanCode = currency.code.trim().toUpperCase();
  if (!cleanCode) return getStoredCustomCurrencies();

  const newCustom: CurrencyOption = {
    code: cleanCode,
    name: currency.name?.trim() || cleanCode,
    symbol: currency.symbol?.trim() || cleanCode,
    flag: currency.flag || "🌐",
    country: "Custom",
    isCustom: true,
  };

  const existing = getStoredCustomCurrencies().filter(
    (c) => c.code !== cleanCode
  );
  const updated = [newCustom, ...existing];

  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error("Failed to save custom currency to localStorage:", err);
  }

  return updated;
}

export function deleteStoredCustomCurrency(code: string): CurrencyOption[] {
  if (typeof window === "undefined") return [];
  const cleanCode = code.trim().toUpperCase();
  const existing = getStoredCustomCurrencies().filter(
    (c) => c.code !== cleanCode
  );
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(existing));
  } catch (err) {
    console.error("Failed to delete custom currency from localStorage:", err);
  }
  return existing;
}

export function findCurrency(
  code: string,
  customList: CurrencyOption[] = []
): CurrencyOption {
  const normalized = (code || "").trim().toUpperCase();
  const foundInCustom = customList.find((c) => c.code === normalized);
  if (foundInCustom) return foundInCustom;

  const foundInBuiltin = ALL_BUILTIN_CURRENCIES.find(
    (c) => c.code === normalized
  );
  if (foundInBuiltin) return foundInBuiltin;

  // Fallback for custom or unrecognized code:
  return {
    code: normalized || "USD",
    name: normalized ? `${normalized} (Custom)` : "US Dollar",
    symbol: normalized ? normalized : "$",
    flag: "🌐",
    country: "Custom Currency",
    isCustom: true,
  };
}
