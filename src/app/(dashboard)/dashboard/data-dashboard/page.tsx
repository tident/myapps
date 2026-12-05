"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

/* ==========================================================================
 * TYPES
 * ========================================================================== */

type Transaction = {
  id: string;
  aktivitas: string;
  tempat: string;
  bulan: string;
  dateKey: string;
  kategori: string;
  namaItem: string;
  harga: number;
  isEssential: boolean;
};

type LoadStatus = "loading" | "success" | "error";

type SectionKey =
  | "esensial"
  | "perilaku"
  | "tren"
  | "terbesar"
  | "kategori"
  | "tempat"
  | "aktivitas";

type ApiResponse = {
  status: unknown;
  data?: unknown;
  message?: unknown;
};

type DataQuality = {
  duplicates: number;
  skippedNoId: number;
  invalidPrice: number;
  noDate: number;
};

type ParseResult = {
  items: Transaction[];
  quality: DataQuality;
};

type TrendPoint = {
  bulan: string;
  total: number;
  items: number;
  days: number;
};

type DailyGroup = {
  bulan: string;
  dateKey: string;
  aktivitas: string;
  places: string[];
  total: number;
  items: number;
};

type RankedItem = {
  name: string;
  total: number;
};

type ToastState = {
  type: "success" | "error";
  message: string;
} | null;

/* ==========================================================================
 * KONSTANTA
 * ========================================================================== */

const MONTH_ORDER = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const UNKNOWN_MONTH = "Tanpa Bulan";
const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 20_000;
const TOAST_DURATION_MS = 3_500;

const ESSENTIAL_KEYWORDS = [
  "makan utama", "makanan", "transport", "bensin", "parkir", "tol", "kebutuhan pokok", "tagihan",
];

const CARD = "rounded-2xl border border-slate-200/80 bg-white shadow-sm";

const ICON_CHART = "M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z";
const ICON_WALLET = "M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z";
const ICON_CALENDAR = "M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5";
const ICON_TREND = "M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941";
const ICON_CHEVRON = "M19.5 8.25l-7.5 7.5-7.5-7.5";
const ICON_REFRESH = "M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99";
const ICON_ALERT = "M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z";
const ICON_INBOX = "M2.25 13.5h3.86a2.25 2.25 0 012.012 1.244l.256.512a2.25 2.25 0 002.013 1.244h3.218a2.25 2.25 0 002.013-1.244l.256-.512a2.25 2.25 0 012.013-1.244h3.859m-19.5.338V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18v-4.162c0-.224-.034-.447-.1-.661L19.24 5.338a2.25 2.25 0 00-2.15-1.588H6.911a2.25 2.25 0 00-2.15 1.588L2.35 13.177a2.25 2.25 0 00-.1.661z";

/* ==========================================================================
 * HELPER FORMAT
 * ========================================================================== */

const rupiahFormatter = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const dateFormatter = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const timeFormatter = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

function formatRupiah(angka: number): string { return rupiahFormatter.format(Math.round(angka)); }
function formatCompactRupiah(angka: number): string {
  const abs = Math.abs(angka);
  const sign = angka < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1).replace(".", ",").replace(",0", "")} M`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1).replace(".", ",").replace(",0", "")} jt`;
  if (abs >= 1_000) {
    const rb = Math.round(abs / 1_000);
    return rb >= 1_000 ? `${sign}1 jt` : `${sign}${rb} rb`;
  }
  return `${sign}${Math.round(abs)}`;
}
function formatPercent(ratio: number): string {
  const value = ratio * 100;
  return value < 10 && value > 0 ? `${value.toFixed(1).replace(".", ",")}%` : `${Math.round(value)}%`;
}
function formatDateKey(dateKey: string): string {
  if (!dateKey) return "Tanpa tanggal";
  const [y, m, d] = dateKey.split("-").map(Number);
  return dateFormatter.format(new Date(Date.UTC(y, m - 1, d)));
}

/* ==========================================================================
 * HELPER PARSING
 * ========================================================================== */

function pad2(n: number): string { return String(n).padStart(2, "0"); }
function ymdToKey(y: number, m: number, d: number): string {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return "";
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1) return "";
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return "";
  return `${y}-${pad2(m)}-${pad2(d)}`;
}
function keyFromUtcDate(date: Date): string { return ymdToKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()); }
function keyFromEpochJakarta(ms: number): string {
  if (!Number.isFinite(ms)) return "";
  return keyFromUtcDate(new Date(ms + JAKARTA_OFFSET_MS));
}

/**
 * Normalisasi tanggal. Mendukung format DD/MM/YYYY (Indonesia) dan YYYY-MM-DD.
 * Menggunakan trik split untuk menghindari pergeseran zona waktu.
 */
function parseDateKey(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  if (value instanceof Date) return keyFromEpochJakarta(value.getTime());
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "";
    if (value > 20_000 && value < 80_000) return keyFromUtcDate(new Date(Math.round((value - 25_569) * 86_400_000)));
    if (value > 1e11) return keyFromEpochJakarta(value);
    return "";
  }
  const s = String(value).trim();
  if (!s) return "";

  // Format YYYY-MM-DD
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?)?$/.exec(s);
  if (m) return ymdToKey(Number(m[1]), Number(m[2]), Number(m[3]));

  // Format DD/MM/YYYY atau MM/DD/YYYY (kita asumsikan DD/MM/YYYY karena data Indonesia)
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  if (m) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    const y = Number(m[3]);
    // Jika bulan > 12, berarti formatnya MM/DD/YYYY
    if (mo > 12) return ymdToKey(y, d, mo);
    return ymdToKey(y, mo, d); // Default DD/MM/YYYY
  }

  const parsed = Date.parse(s);
  return Number.isNaN(parsed) ? "" : keyFromEpochJakarta(parsed);
}

function weekdayOf(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function parseRupiah(value: unknown): number | null {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const raw = String(value).trim();
  if (!raw) return 0;
  const cleaned = raw.replace(/rp\.?/gi, "").replace(/\s/g, "").replace(/[^\d.,\-()]/g, "");
  const negative = cleaned.startsWith("-") || (cleaned.startsWith("(") && cleaned.endsWith(")"));
  const body = cleaned.replace(/[-()]/g, "");
  if (!body || !/\d/.test(body)) return null;
  const lastDot = body.lastIndexOf(".");
  const lastComma = body.lastIndexOf(",");
  let normalized: string;
  if (lastDot >= 0 && lastComma >= 0) {
    const decimalSep = lastDot > lastComma ? "." : ",";
    const thousandSep = decimalSep === "." ? "," : ".";
    normalized = body.split(thousandSep).join("").replace(decimalSep, ".");
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? "." : ",";
    const parts = body.split(sep);
    const isThousands = parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0] !== "0");
    normalized = isThousands ? parts.join("") : parts.join(".");
  } else {
    normalized = body;
  }
  const num = Number(normalized);
  if (!Number.isFinite(num)) return null;
  return negative ? -num : num;
}

function toText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Date) return value.toISOString();
  return "";
}

function normKey(value: string): string { return value.trim().toLowerCase(); }
function monthRank(bulan: string): number {
  const idx = MONTH_ORDER.indexOf(bulan);
  return idx >= 0 ? idx : MONTH_ORDER.length;
}
function normalizeMonth(raw: string, dateKey: string): string {
  const t = raw.trim().toLowerCase();
  if (t) {
    if (/^\d{1,2}$/.test(t)) {
      const idx = Number(t) - 1;
      if (idx >= 0 && idx < 12) return MONTH_ORDER[idx];
    }
    if (t.length >= 3) {
      const found = MONTH_ORDER.find((m) => m.toLowerCase() === t) ?? MONTH_ORDER.find((m) => m.slice(0, 3).toLowerCase() === t.slice(0, 3));
      if (found) return found;
    }
  }
  if (dateKey) {
    const fromDate = MONTH_ORDER[Number(dateKey.slice(5, 7)) - 1];
    if (fromDate) return fromDate;
  }
  return raw.trim() || UNKNOWN_MONTH;
}
function isEssentialCategory(kategori: string): boolean {
  const lower = kategori.toLowerCase();
  const words = lower.split(/[^a-z0-9]+/).filter(Boolean);
  return ESSENTIAL_KEYWORDS.some((k) => (k.length <= 4 ? words.includes(k) : lower.includes(k)));
}
function isApiResponse(value: unknown): value is ApiResponse { return typeof value === "object" && value !== null && "status" in value; }

function parseRows(rows: unknown[]): ParseResult {
  const quality: DataQuality = { duplicates: 0, skippedNoId: 0, invalidPrice: 0, noDate: 0 };
  const seen = new Set<string>();
  const items: Transaction[] = [];
  for (const row of rows.slice(1)) {
    if (!Array.isArray(row)) continue;
    const id = toText(row[0]);
    if (!id) { quality.skippedNoId += 1; continue; }
    const dateKey = parseDateKey(row[4]);
    const hargaParsed = parseRupiah(row[7]);
    if (hargaParsed === null) quality.invalidPrice += 1;
    if (!dateKey) quality.noDate += 1;
    const kategori = toText(row[5]) || "Lainnya";
    const transaction: Transaction = {
      id, aktivitas: toText(row[1]) || "-", tempat: toText(row[2]) || "-",
      bulan: normalizeMonth(toText(row[3]), dateKey), dateKey, kategori,
      namaItem: toText(row[6]) || "-", harga: hargaParsed ?? 0, isEssential: isEssentialCategory(kategori),
    };
    const signature = [transaction.id, transaction.aktivitas, transaction.tempat, transaction.dateKey, transaction.kategori, transaction.namaItem, transaction.harga].join("\u0001");
    if (seen.has(signature)) { quality.duplicates += 1; continue; }
    seen.add(signature);
    items.push(transaction);
  }
  return { items, quality };
}

/* ==========================================================================
 * HELPER ANALITIK
 * ========================================================================== */

function addToRanking(map: Map<string, RankedItem>, rawName: string, harga: number): void {
  const key = normKey(rawName);
  if (!key || key === "-") return;
  const existing = map.get(key);
  if (existing) existing.total += harga;
  else map.set(key, { name: rawName.trim(), total: harga });
}
function topFive(map: Map<string, RankedItem>): RankedItem[] {
  return [...map.values()].filter((x) => x.total > 0).sort((a, b) => b.total - a.total).slice(0, 5);
}
function splitRatio(a: number, b: number) {
  const ca = Math.max(0, a);
  const cb = Math.max(0, b);
  const sum = ca + cb;
  if (sum <= 0) return { aRatio: 0, bRatio: 0, aPct: 0, bPct: 0, hasData: false };
  const aPct = Math.round((ca / sum) * 100);
  return { aRatio: ca / sum, bRatio: cb / sum, aPct, bPct: 100 - aPct, hasData: true };
}

/* ==========================================================================
 * KOMPONEN KECIL
 * ========================================================================== */

function Icon({ path, className = "h-5 w-5", strokeWidth = 1.8 }: { path: string; className?: string; strokeWidth?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={strokeWidth} stroke="currentColor" className={className} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
    </svg>
  );
}

const TONES = {
  indigo: { bg: "bg-indigo-50", text: "text-indigo-600" },
  emerald: { bg: "bg-emerald-50", text: "text-emerald-600" },
  amber: { bg: "bg-amber-50", text: "text-amber-600" },
} as const;

function MetricCard({ label, value, unit, iconPath, tone, footer }: { label: string; value: string; unit?: string; iconPath: string; tone: keyof typeof TONES; footer: ReactNode }) {
  const t = TONES[tone];
  return (
    <div className={`${CARD} p-6 transition-shadow hover:shadow-md`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-500">{label}</p>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="truncate text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{value}</p>
            {unit && <span className="text-sm font-semibold text-slate-500">{unit}</span>}
          </div>
        </div>
        <div className={`shrink-0 rounded-xl p-3 ${t.bg} ${t.text}`}><Icon path={iconPath} className="h-6 w-6" /></div>
      </div>
      <div className="mt-4 text-xs font-medium text-slate-500">{footer}</div>
    </div>
  );
}

function CollapsibleCard({ title, subtitle, isOpen, onToggle, className = "", bodyClassName = "", children }: { title: string; subtitle?: string; isOpen: boolean; onToggle: () => void; className?: string; bodyClassName?: string; children: ReactNode }) {
  const bodyId = useId();
  return (
    <section className={`flex flex-col ${CARD} ${className}`}>
      <button type="button" onClick={onToggle} aria-expanded={isOpen} aria-controls={bodyId} className="flex cursor-pointer items-center justify-between gap-3 rounded-t-2xl p-6 text-left transition hover:bg-slate-50/70 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        <Icon path={ICON_CHEVRON} strokeWidth={2} className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {isOpen && <div id={bodyId} className={`flex-1 ${bodyClassName}`}>{children}</div>}
    </section>
  );
}

function EmptyHint({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center">
      <Icon path={ICON_INBOX} className="h-8 w-8 text-slate-300" />
      <p className="text-sm text-slate-400">{message}</p>
    </div>
  );
}

function LeaderboardCard({ title, subtitle, items, grandTotal, barColor, textColor, isOpen, onToggle }: { title: string; subtitle: string; items: RankedItem[]; grandTotal: number; barColor: string; textColor: string; isOpen: boolean; onToggle: () => void }) {
  const max = items[0]?.total || 1;
  return (
    <CollapsibleCard title={title} subtitle={subtitle} isOpen={isOpen} onToggle={onToggle} bodyClassName="p-6 pt-2">
      {items.length === 0 ? <EmptyHint message="Belum ada data untuk periode ini." /> : (
        <ol className="space-y-4">
          {items.map((item, idx) => {
            const badgeStyle = idx === 0 ? "bg-amber-100 text-amber-700" : idx === 1 ? "bg-slate-200 text-slate-700" : idx === 2 ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-500";
            const width = Math.min(100, Math.max(0, (item.total / max) * 100));
            const share = grandTotal > 0 ? item.total / grandTotal : 0;
            return (
              <li key={item.name}>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${badgeStyle}`}>{idx + 1}</span>
                    <span className="truncate font-semibold text-slate-700" title={item.name}>{item.name}</span>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className={`text-xs font-bold ${textColor}`}>{formatRupiah(item.total)}</span>
                    <span className="ml-1.5 text-[11px] text-slate-400">{formatPercent(share)}</span>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${barColor} transition-[width] duration-500 motion-reduce:transition-none`} style={{ width: `${width}%` }} />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </CollapsibleCard>
  );
}

function Toast({ toast }: { toast: ToastState }) {
  if (!toast) return null;
  const isError = toast.type === "error";
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center sm:inset-x-auto sm:right-6 sm:bottom-6">
      <div className={`flex max-w-md items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg ${isError ? "bg-rose-600" : "bg-slate-900"}`}>
        <span className={`h-2 w-2 shrink-0 rounded-full ${isError ? "bg-rose-200" : "bg-emerald-400"}`} />
        <span>{toast.message}</span>
      </div>
    </div>
  );
}

/* ==========================================================================
 * HALAMAN UTAMA
 * ========================================================================== */

export default function DataDashboardPage() {
  const [data, setData] = useState<Transaction[]>([]);
  const [quality, setQuality] = useState<DataQuality>({ duplicates: 0, skippedNoId: 0, invalidPrice: 0, noDate: 0 });
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [toast, setToast] = useState<ToastState>(null);

  const [selectedMonth, setSelectedMonth] = useState("");
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);
  const [pinnedMonth, setPinnedMonth] = useState<string | null>(null);

  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    esensial: true, perilaku: true, tren: true, terbesar: true, kategori: true, tempat: true, aktivitas: true,
  });

  const toggleSection = (key: SectionKey) => { setOpenSections((prev) => ({ ...prev, [key]: !prev[key] })); };

  const controllerRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: "success" | "error", message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, message });
    toastTimerRef.current = setTimeout(() => setToast(null), TOAST_DURATION_MS);
  }, []);

  const loadData = useCallback(async (mode: "initial" | "refresh") => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    let timedOut = false;
    const timeoutId = setTimeout(() => { timedOut = true; controller.abort(); }, FETCH_TIMEOUT_MS);
    if (mode === "initial") setStatus("loading"); else setIsRefreshing(true);

    try {
      const backendUrl = process.env.NEXT_PUBLIC_APPS_SCRIPT_URL;
      if (!backendUrl) throw new Error("Variabel NEXT_PUBLIC_APPS_SCRIPT_URL belum diatur.");
      const separator = backendUrl.includes("?") ? "&" : "?";
      const response = await fetch(`${backendUrl}${separator}action=getDataCenter`, { method: "GET", cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error(`Server merespons dengan status ${response.status}.`);
      let result: unknown;
      try { result = await response.json(); } catch { throw new Error("Respons backend bukan JSON yang valid."); }
      if (!isApiResponse(result)) throw new Error("Format respons backend tidak dikenali.");
      if (result.status !== "success") throw new Error(typeof result.message === "string" && result.message ? result.message : "Backend tidak mengembalikan status success.");
      if (!Array.isArray(result.data)) throw new Error("Format data dari backend tidak sesuai (data bukan array).");

      const parsed = parseRows(result.data);
      if (controllerRef.current !== controller) return;
      setData(parsed.items);
      setQuality(parsed.quality);
      setErrorMessage("");
      setLastUpdated(new Date());
      setStatus("success");
      if (mode === "refresh") showToast("success", "Data berhasil diperbarui.");
    } catch (error) {
      if (controllerRef.current !== controller) return;
      const message = timedOut ? "Waktu tunggu habis. Server tidak merespons dalam 20 detik." : error instanceof Error ? error.message : "Terjadi kesalahan yang tidak diketahui.";
      console.error("Gagal mengambil data:", error);
      if (mode === "initial") { setErrorMessage(message); setStatus("error"); } else { showToast("error", `Gagal memperbarui data. ${message}`); }
    } finally {
      clearTimeout(timeoutId);
      if (controllerRef.current === controller) setIsRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData("initial");
    return () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [loadData]);

  const availableMonths = useMemo(() => {
    const unique = [...new Set(data.map((item) => item.bulan))];
    return unique.sort((a, b) => monthRank(a) - monthRank(b));
  }, [data]);

  const effectiveMonth = availableMonths.includes(selectedMonth) ? selectedMonth : "";

  const filteredData = useMemo(() => {
    if (!effectiveMonth) return data;
    return data.filter((item) => item.bulan === effectiveMonth);
  }, [data, effectiveMonth]);

  const trend = useMemo<TrendPoint[]>(() => {
    const map = new Map<string, { total: number; items: number; days: Set<string> }>();
    for (const t of data) {
      let entry = map.get(t.bulan);
      if (!entry) { entry = { total: 0, items: 0, days: new Set() }; map.set(t.bulan, entry); }
      entry.total += t.harga; entry.items += 1; if (t.dateKey) entry.days.add(t.dateKey);
    }
    return [...map.entries()].map(([bulan, e]) => ({ bulan, total: e.total, items: e.items, days: e.days.size })).sort((a, b) => monthRank(a.bulan) - monthRank(b.bulan));
  }, [data]);

  const maxTrendTotal = useMemo(() => Math.max(...trend.map((t) => t.total), 0) || 1, [trend]);

  const analytics = useMemo(() => {
    let totalPengeluaran = 0;
    let esensial = 0;
    let lifestyle = 0;
    let weekdayTotal = 0;
    let weekendTotal = 0;
    let weekdayTxCount = 0;
    let weekendTxCount = 0;
    let tanpaTanggal = 0;

    const uniqueDays = new Set<string>();
    const weekdayDays = new Set<string>();
    const weekendDays = new Set<string>();

    const kategoriMap = new Map<string, RankedItem>();
    const tempatMap = new Map<string, RankedItem>();
    const aktivitasMap = new Map<string, RankedItem>();
    const dailyGroups = new Map<string, DailyGroup>();

    for (const t of filteredData) {
      totalPengeluaran += t.harga;
      if (t.isEssential) esensial += t.harga;
      else lifestyle += t.harga;

      if (t.dateKey) {
        uniqueDays.add(t.dateKey);
        const dow = weekdayOf(t.dateKey);
        if (dow === 0 || dow === 6) {
          weekendTotal += t.harga;
          weekendTxCount += 1; // Menghitung jumlah transaksi
          weekendDays.add(t.dateKey);
        } else {
          weekdayTotal += t.harga;
          weekdayTxCount += 1; // Menghitung jumlah transaksi
          weekdayDays.add(t.dateKey);
        }
      } else {
        tanpaTanggal += 1;
      }

      addToRanking(kategoriMap, t.kategori, t.harga);
      addToRanking(tempatMap, t.tempat, t.harga);
      addToRanking(aktivitasMap, t.aktivitas, t.harga);

      const groupKey = `${t.bulan}\u0001${t.dateKey}\u0001${normKey(t.aktivitas)}`;
      let group = dailyGroups.get(groupKey);
      if (!group) {
        group = { bulan: t.bulan, dateKey: t.dateKey, aktivitas: t.aktivitas, places: [], total: 0, items: 0 };
        dailyGroups.set(groupKey, group);
      }
      group.total += t.harga;
      group.items += 1;
      if (t.tempat !== "-" && !group.places.includes(t.tempat)) group.places.push(t.tempat);
    }

    const peakByMonth = new Map<string, DailyGroup>();
    for (const group of dailyGroups.values()) {
      const current = peakByMonth.get(group.bulan);
      if (!current || group.total > current.total) peakByMonth.set(group.bulan, group);
    }
    const peaks = [...peakByMonth.values()].sort((a, b) => monthRank(a.bulan) - monthRank(b.bulan));
    const totalPertemuan = uniqueDays.size;

    return {
      totalPengeluaran,
      totalTransaksi: filteredData.length,
      totalPertemuan,
      rataRataHarian: totalPertemuan > 0 ? totalPengeluaran / totalPertemuan : 0,
      tanpaTanggal, esensial, lifestyle,
      ratio: splitRatio(esensial, lifestyle),
      weekdayTotal, weekendTotal,
      weekdayTxCount, weekendTxCount, // Transaksi
      weekdayAvg: weekdayDays.size > 0 ? weekdayTotal / weekdayDays.size : 0,
      weekendAvg: weekendDays.size > 0 ? weekendTotal / weekendDays.size : 0,
      weekdayDayCount: weekdayDays.size,
      weekendDayCount: weekendDays.size,
      time: splitRatio(weekdayTotal, weekendTotal),
      peaks,
      topKategori: topFive(kategoriMap),
      topTempat: topFive(tempatMap),
      topAktivitas: topFive(aktivitasMap),
    };
  }, [filteredData]);

  const activeMonth = hoveredMonth ?? pinnedMonth;
  const activeTrend = useMemo(() => {
    if (!activeMonth) return null;
    const index = trend.findIndex((t) => t.bulan === activeMonth);
    if (index < 0) return null;
    const current = trend[index];
    const previous = index > 0 ? trend[index - 1] : null;
    const delta = previous && previous.total > 0 ? (current.total - previous.total) / previous.total : null;
    return { current, previous, delta };
  }, [activeMonth, trend]);

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const esensialLen = analytics.ratio.aRatio * circumference;
  const lifestyleLen = analytics.ratio.bRatio * circumference;

  const qualityNotes: string[] = [];
  if (quality.duplicates > 0) qualityNotes.push(`${quality.duplicates} baris duplikat persis diabaikan`);
  if (quality.noDate > 0) qualityNotes.push(`${quality.noDate} transaksi tanpa tanggal valid (tidak dihitung pada hari aktif dan weekday/weekend)`);
  if (quality.invalidPrice > 0) qualityNotes.push(`${quality.invalidPrice} harga tidak terbaca (dihitung Rp 0)`);
  if (quality.skippedNoId > 0) qualityNotes.push(`${quality.skippedNoId} baris tanpa ID dilewati`);

  /* RENDER: LOADING & ERROR */
  if (status === "loading") {
    return (
      <div role="status" className="flex h-full min-h-[60vh] flex-col items-center justify-center space-y-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600 motion-reduce:animate-none" />
        <p className="text-sm font-medium text-slate-500">Menyiapkan data analitik...</p>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <div className={`${CARD} w-full max-w-md p-8 text-center`}>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600"><Icon path={ICON_ALERT} className="h-6 w-6" /></div>
          <h1 className="mt-4 text-lg font-bold text-slate-900">Data tidak dapat dimuat</h1>
          <p className="mt-2 text-sm text-slate-500">{errorMessage}</p>
          <button type="button" onClick={() => void loadData("initial")} className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500">
            <Icon path={ICON_REFRESH} className="h-4 w-4" strokeWidth={2} /> Coba lagi
          </button>
        </div>
      </div>
    );
  }

  /* RENDER: DASHBOARD */
  const hasData = data.length > 0;

  return (
    <div className="space-y-6 pb-12">
      <Toast toast={toast} />

      <header className={`flex flex-col gap-4 ${CARD} p-6 lg:flex-row lg:items-center lg:justify-between`}>
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm"><Icon path={ICON_CHART} className="h-6 w-6" strokeWidth={2} /></div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Executive Expense Analytics</h1>
            <p className="text-xs text-slate-500 sm:text-sm">Financial Intelligence & Spending Breakdown {lastUpdated && (<span className="text-slate-400"> · Diperbarui {timeFormatter.format(lastUpdated)} WIB</span>)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="filter-periode" className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
            <span className="text-xs font-semibold text-slate-500">Periode</span>
            <select id="filter-periode" value={effectiveMonth} onChange={(e) => setSelectedMonth(e.target.value)} disabled={!hasData} className="cursor-pointer bg-transparent text-sm font-semibold text-slate-800 outline-none disabled:cursor-not-allowed disabled:opacity-60">
              <option value="">Semua Bulan</option>
              {availableMonths.map((b) => (<option key={b} value={b}>{b}</option>))}
            </select>
          </label>
          <button type="button" onClick={() => void loadData("refresh")} disabled={isRefreshing} aria-label="Muat ulang data" className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-wait disabled:opacity-70">
            <Icon path={ICON_REFRESH} strokeWidth={2} className={`h-4 w-4 ${isRefreshing ? "animate-spin motion-reduce:animate-none" : ""}`} /> <span>{isRefreshing ? "Memuat..." : "Refresh"}</span>
          </button>
        </div>
      </header>

      {qualityNotes.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <p className="font-semibold">Catatan kualitas data</p>
          <ul className="mt-1 list-inside list-disc space-y-0.5">
            {qualityNotes.map((note) => (<li key={note}>{note}</li>))}
          </ul>
        </div>
      )}

      {!hasData ? (
        <div className={`${CARD} px-6 py-14 text-center`}>
          <Icon path={ICON_INBOX} className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-4 text-base font-bold text-slate-900">Belum ada data transaksi</h2>
          <p className="mt-1 text-sm text-slate-500">Data akan tampil di sini setelah transaksi tercatat di Google Spreadsheet.</p>
          <button type="button" onClick={() => void loadData("refresh")} disabled={isRefreshing} className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-wait disabled:opacity-70">
            <Icon path={ICON_REFRESH} className="h-4 w-4" strokeWidth={2} /> Muat ulang data
          </button>
        </div>
      ) : (
        <>
          {/* 1. KARTU METRIK UTAMA */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <MetricCard label="Total pengeluaran" value={formatRupiah(analytics.totalPengeluaran)} iconPath={ICON_WALLET} tone="indigo" footer={effectiveMonth ? `Periode bulan ${effectiveMonth}` : "Akumulasi seluruh periode"} />
            <MetricCard label="Total pertemuan" value={String(analytics.totalPertemuan)} unit="Hari" iconPath={ICON_CALENDAR} tone="emerald" footer={<span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{analytics.totalTransaksi} item transaksi</span>} />
            <MetricCard label="Rata-rata harian" value={formatRupiah(analytics.rataRataHarian)} iconPath={ICON_TREND} tone="amber" footer="Rata-rata pengeluaran per tanggal aktif" />
          </div>

          {/* 2 & 3. DONUT (ESENSIAL VS LIFESTYLE) & STACKED BAR (WAKTU) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <CollapsibleCard title="Proporsi Esensial vs Lifestyle" subtitle="Distribusi alokasi kebutuhan pokok & hiburan" isOpen={openSections.esensial} onToggle={() => toggleSection("esensial")} bodyClassName="flex flex-col items-center justify-center gap-6 p-6 pt-2 sm:flex-row">
              {!analytics.ratio.hasData ? (<div className="w-full"><EmptyHint message="Belum ada pengeluaran positif untuk dihitung." /></div>) : (
                <>
                  <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
                    <svg className="h-full w-full -rotate-90" viewBox="0 0 128 128" role="img" aria-label={`Esensial ${analytics.ratio.aPct} persen, lifestyle ${analytics.ratio.bPct} persen`}>
                      <circle cx="64" cy="64" r={radius} fill="none" strokeWidth="16" className="stroke-slate-100" />
                      <circle cx="64" cy="64" r={radius} fill="none" strokeWidth="16" strokeDasharray={`${lifestyleLen} ${circumference - lifestyleLen}`} strokeDashoffset={-esensialLen} className="stroke-rose-500 transition-[stroke-dasharray,stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"><title>{`Lifestyle: ${formatRupiah(analytics.lifestyle)} (${analytics.ratio.bPct}%)`}</title></circle>
                      <circle cx="64" cy="64" r={radius} fill="none" strokeWidth="16" strokeDasharray={`${esensialLen} ${circumference - esensialLen}`} className="stroke-emerald-500 transition-[stroke-dasharray] duration-700 ease-out motion-reduce:transition-none"><title>{`Esensial: ${formatRupiah(analytics.esensial)} (${analytics.ratio.aPct}%)`}</title></circle>
                    </svg>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-[11px] font-semibold text-slate-400">Esensial</span>
                      <span className="text-xl font-extrabold text-slate-800">{analytics.ratio.aPct}%</span>
                    </div>
                  </div>
                  <div className="w-full space-y-4">
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2"><span className="h-3 w-3 shrink-0 rounded-full bg-emerald-500" /><span className="text-sm font-semibold text-slate-700">Esensial</span></div>
                        <span className="text-sm font-bold text-emerald-700">{analytics.ratio.aPct}%</span>
                      </div>
                      <p className="mt-1 pl-5 text-sm font-bold text-slate-900">{formatRupiah(analytics.esensial)}</p>
                      <p className="mt-0.5 pl-5 text-[11px] text-slate-500">Kategori: {ESSENTIAL_KEYWORDS.join(", ")}</p>
                    </div>
                    <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2"><span className="h-3 w-3 shrink-0 rounded-full bg-rose-500" /><span className="text-sm font-semibold text-slate-700">Lifestyle</span></div>
                        <span className="text-sm font-bold text-rose-700">{analytics.ratio.bPct}%</span>
                      </div>
                      <p className="mt-1 pl-5 text-sm font-bold text-slate-900">{formatRupiah(analytics.lifestyle)}</p>
                      <p className="mt-0.5 pl-5 text-[11px] text-slate-500">Seluruh kategori di luar daftar esensial</p>
                    </div>
                  </div>
                </>
              )}
            </CollapsibleCard>

            <CollapsibleCard title="Perilaku Belanja (Waktu)" subtitle="Perbandingan pengeluaran & frekuensi transaksi Weekday vs Weekend" isOpen={openSections.perilaku} onToggle={() => toggleSection("perilaku")} bodyClassName="flex flex-col justify-center space-y-6 p-6 pt-2">
              {!analytics.time.hasData ? (<EmptyHint message="Belum ada transaksi bertanggal valid untuk periode ini." />) : (
                <>
                  <div>
                    <div className="mb-2 flex justify-between text-xs font-bold">
                      <span className="text-blue-600">Weekday ({analytics.time.aPct}%)</span>
                      <span className="text-orange-600">Weekend ({analytics.time.bPct}%)</span>
                    </div>
                    <div className="flex h-5 w-full overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`Weekday ${analytics.time.aPct} persen, weekend ${analytics.time.bPct} persen`}>
                      <div className="h-full bg-blue-500 transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${analytics.time.aRatio * 100}%` }} title={`Weekday: ${formatRupiah(analytics.weekdayTotal)}`} />
                      <div className="h-full bg-orange-500 transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${analytics.time.bRatio * 100}%` }} title={`Weekend: ${formatRupiah(analytics.weekendTotal)}`} />
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                      <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-blue-500" /><span className="text-xs font-semibold text-slate-500">Senin – Jumat</span></div>
                      <p className="mt-1.5 text-base font-bold text-slate-900">{formatRupiah(analytics.weekdayTotal)}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{formatRupiah(analytics.weekdayAvg)} / hari · {analytics.weekdayDayCount} hari</p>
                      <p className="mt-1 text-[11px] font-semibold text-blue-600">{analytics.weekdayTxCount} Transaksi</p>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                      <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-orange-500" /><span className="text-xs font-semibold text-slate-500">Sabtu – Minggu</span></div>
                      <p className="mt-1.5 text-base font-bold text-slate-900">{formatRupiah(analytics.weekendTotal)}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{formatRupiah(analytics.weekendAvg)} / hari · {analytics.weekendDayCount} hari</p>
                      <p className="mt-1 text-[11px] font-semibold text-orange-500">{analytics.weekendTxCount} Transaksi</p>
                    </div>
                  </div>
                </>
              )}
            </CollapsibleCard>
          </div>

          {/* 4 & 5. TREN BULANAN & PENGELUARAN TERBESAR */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <CollapsibleCard title="Grafik Tren Pengeluaran Bulanan" subtitle="Seluruh periode · arahkan kursor atau ketuk batang untuk detail" isOpen={openSections.tren} onToggle={() => toggleSection("tren")} bodyClassName="p-6 pt-2">
              {trend.length === 0 ? (<EmptyHint message="Belum ada data transaksi." />) : (
                <div>
                  <div className="mb-4 min-h-[3.5rem] rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-2.5 text-xs" aria-live="polite">
                    {activeTrend ? (
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <div>
                          <p className="font-bold text-slate-900">{activeTrend.current.bulan}</p>
                          <p className="text-sm font-extrabold text-indigo-600">{formatRupiah(activeTrend.current.total)}</p>
                        </div>
                        <div className="text-right text-slate-500">
                          <p>{activeTrend.current.days} hari aktif · {activeTrend.current.items} item</p>
                          {activeTrend.delta !== null && activeTrend.previous && (
                            <p className={activeTrend.delta > 0 ? "font-semibold text-rose-600" : "font-semibold text-emerald-600"}>
                              {activeTrend.delta > 0 ? "Naik " : activeTrend.delta < 0 ? "Turun " : ""}{formatPercent(Math.abs(activeTrend.delta))} vs {activeTrend.previous.bulan}
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (<p className="py-1.5 text-slate-400">Pilih salah satu batang untuk melihat total, hari aktif, dan perubahan bulanan.</p>)}
                  </div>

                  <div className="flex">
                    <div className="relative h-48 w-12 shrink-0 text-[10px] font-medium text-slate-400">
                      <span className="absolute right-2 top-0 -translate-y-1/2">{formatCompactRupiah(maxTrendTotal)}</span>
                      <span className="absolute right-2 top-1/2 -translate-y-1/2">{formatCompactRupiah(maxTrendTotal / 2)}</span>
                      <span className="absolute bottom-0 right-2 translate-y-1/2">0</span>
                    </div>

                    <div className="min-w-0 flex-1 overflow-x-auto pb-1">
                      <div style={{ minWidth: `${trend.length * 48}px` }}>
                        <div className="relative h-48">
                          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                            <div className="border-t border-dashed border-slate-200" />
                            <div className="border-t border-dashed border-slate-200" />
                            <div className="border-t border-slate-300" />
                          </div>

                          <div className="absolute inset-0 flex items-end gap-1.5 px-1">
                            {trend.map((item) => {
                              const heightPct = item.total > 0 ? Math.max((item.total / maxTrendTotal) * 100, 2) : 0;
                              const isActive = activeMonth === item.bulan;
                              const isSelected = effectiveMonth === item.bulan;
                              const isDimmed = effectiveMonth !== "" && !isSelected && !isActive;
                              return (
                                <button key={item.bulan} type="button" onMouseEnter={() => setHoveredMonth(item.bulan)} onMouseLeave={() => setHoveredMonth(null)} onFocus={() => setHoveredMonth(item.bulan)} onBlur={() => setHoveredMonth(null)} onClick={() => setPinnedMonth((prev) => (prev === item.bulan ? null : item.bulan))} aria-pressed={pinnedMonth === item.bulan} aria-label={`${item.bulan}: ${formatRupiah(item.total)}, ${item.days} hari aktif`} className="flex h-full min-w-0 flex-1 cursor-pointer items-end justify-center rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500">
                                  {item.total > 0 ? (<div style={{ height: `${heightPct}%` }} className={`w-full max-w-[40px] rounded-t-md transition-all duration-500 motion-reduce:transition-none ${isActive || isSelected ? "bg-indigo-600" : "bg-indigo-400"} ${isDimmed ? "opacity-40" : ""}`} />) : (<div className="h-0.5 w-full max-w-[40px] bg-slate-300" />)}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex gap-1.5 px-1 pt-2">
                          {trend.map((item) => (
                            <div key={item.bulan} className="min-w-0 flex-1 text-center">
                              <p className={`text-xs font-bold ${effectiveMonth === item.bulan ? "text-indigo-600" : "text-slate-600"}`}>{item.bulan === UNKNOWN_MONTH ? "N/A" : item.bulan.slice(0, 3)}</p>
                              <p className="text-[10px] font-medium text-slate-400">{formatCompactRupiah(item.total)}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </CollapsibleCard>

            <CollapsibleCard title="Pengeluaran Terbesar Per Bulan" subtitle="Akumulasi aktivitas harian tertinggi tiap bulan" isOpen={openSections.terbesar} onToggle={() => toggleSection("terbesar")} bodyClassName="max-h-80 space-y-3 overflow-y-auto p-6 pt-2">
              {analytics.peaks.length === 0 ? (<EmptyHint message="Belum ada data transaksi." />) : (
                analytics.peaks.map((group) => (
                  <div key={`${group.bulan}-${group.dateKey}-${group.aktivitas}`} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4 transition hover:border-indigo-200 hover:bg-indigo-50/30">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2"><span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-700">{group.bulan}</span><span className="text-xs text-slate-400">{formatDateKey(group.dateKey)}</span></div>
                      <p className="truncate text-sm font-bold text-slate-800" title={group.aktivitas}>{group.aktivitas}</p>
                      <p className="truncate text-xs text-slate-500">{group.places.length > 0 ? group.places.slice(0, 2).join(", ") : "-"}{group.places.length > 2 ? ` +${group.places.length - 2}` : ""}{` · ${group.items} item`}</p>
                    </div>
                    <span className="shrink-0 text-sm font-extrabold text-indigo-600">{formatRupiah(group.total)}</span>
                  </div>
                ))
              )}
            </CollapsibleCard>
          </div>

          {/* 6. LEADERBOARD TOP 5 */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <LeaderboardCard title="Top 5 Kategori" subtitle="Berdasarkan total pengeluaran" items={analytics.topKategori} grandTotal={analytics.totalPengeluaran} barColor="bg-indigo-600" textColor="text-indigo-600" isOpen={openSections.kategori} onToggle={() => toggleSection("kategori")} />
            <LeaderboardCard title="Top 5 Tempat Terfavorit" subtitle="Berdasarkan total pengeluaran" items={analytics.topTempat} grandTotal={analytics.totalPengeluaran} barColor="bg-emerald-500" textColor="text-emerald-600" isOpen={openSections.tempat} onToggle={() => toggleSection("tempat")} />
            <LeaderboardCard title="Top 5 Aktivitas Termahal" subtitle="Berdasarkan total pengeluaran" items={analytics.topAktivitas} grandTotal={analytics.totalPengeluaran} barColor="bg-rose-500" textColor="text-rose-600" isOpen={openSections.aktivitas} onToggle={() => toggleSection("aktivitas")} />
          </div>
        </>
      )}
    </div>
  );
}