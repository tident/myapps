"use client";

import { useEffect, useState, useMemo } from "react";

type DataItem = {
  id: string;
  aktivitas: string;
  tempat: string;
  bulan: string;
  date: string;
  kategori: string;
  nama_item: string;
  harga: string;
};

const MONTH_ORDER = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

export default function DataDashboardPage() {
  const [data, setData] = useState<DataItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState("");
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  // Default terbuka agar data langsung terbaca saat halaman dimuat
  const [openSections, setOpenSections] = useState({
    esensial: true,
    perilaku: true,
    tren: true,
    terbesar: true,
  });

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setIsLoading(true);
    try {
      const backendUrl = process.env.NEXT_PUBLIC_APPS_SCRIPT_URL;
      if (!backendUrl) throw new Error("URL backend tidak ditemukan.");

      const response = await fetch(`${backendUrl}?action=getDataCenter`, { method: "GET" });
      const result = await response.json();

      if (result.status === "success") {
        const rows = result.data.slice(1);
        const formattedData = rows
          .filter((row: any) => row[0])
          .map((row: any) => ({
            id: String(row[0]),
            aktivitas: String(row[1] || "-"),
            tempat: String(row[2] || "-"),
            bulan: String(row[3] || ""),
            date: String(row[4] || ""),
            kategori: String(row[5] || "Lainnya"),
            nama_item: String(row[6] || "-"),
            harga: String(row[7] || "0"),
          }));
        setData(formattedData);
      }
    } catch (error) {
      console.error("Gagal mengambil data:", error);
    } finally {
      setIsLoading(false);
    }
  }

  // Helper Format Rupiah
  const formatRupiah = (angka: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(angka);
  };

  // Helper Ringkas Rupiah untuk Label Grafik (misal: 1,5 jt / 250 rb)
  const formatCompactRupiah = (angka: number) => {
    if (angka >= 1_000_000) return `${(angka / 1_000_000).toFixed(1).replace(".0", "")} jt`;
    if (angka >= 1_000) return `${Math.round(angka / 1_000)} rb`;
    return `${angka}`;
  };

  // Normalisasi Tanggal ke YYYY-MM-DD (Zona Waktu Jakarta) agar tidak duplikat/geser hari
  const normalizeDateKey = (dateString: string) => {
    if (!dateString) return "";
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString.split("T")[0];
    return d.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }); // Output: YYYY-MM-DD
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return "-";
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    });
  };

  // === FILTER BULAN ===
  const filteredData = useMemo(() => {
    if (!selectedMonth) return data;
    return data.filter((item) => item.bulan === selectedMonth);
  }, [data, selectedMonth]);

  const availableMonths = useMemo(() => {
    const unique = [...new Set(data.map((item) => item.bulan))].filter(Boolean);
    return unique.sort((a, b) => MONTH_ORDER.indexOf(a) - MONTH_ORDER.indexOf(b));
  }, [data]);

  // === 1. METRIK UTAMA ===
  const metrics = useMemo(() => {
    let totalPengeluaran = 0;
    const uniqueDays = new Set<string>();

    filteredData.forEach((item) => {
      totalPengeluaran += Number(item.harga) || 0;
      const cleanDate = normalizeDateKey(item.date);
      if (cleanDate) uniqueDays.add(cleanDate);
    });

    const totalPertemuan = uniqueDays.size;
    const rataRataHarian = totalPertemuan > 0 ? totalPengeluaran / totalPertemuan : 0;

    return {
      totalPengeluaran,
      totalPertemuan,
      rataRataHarian,
      totalTransaksi: filteredData.length,
    };
  }, [filteredData]);

  // === 2. ANALISIS BULANAN ===
  const analisisBulanan = useMemo(() => {
    const bulanMap: Record<string, { total: number; items: number; days: Set<string> }> = {};
    const aktivitasHarianMap: Record<
      string,
      { bulan: string; total: number; aktivitas: string; tempat: string; date: string }
    > = {};

    filteredData.forEach((item) => {
      const b = item.bulan || "Tanpa Bulan";
      const cleanDate = normalizeDateKey(item.date);
      const harga = Number(item.harga) || 0;

      if (!bulanMap[b]) {
        bulanMap[b] = { total: 0, items: 0, days: new Set() };
      }
      bulanMap[b].total += harga;
      bulanMap[b].items += 1;
      if (cleanDate) bulanMap[b].days.add(cleanDate);

      const key = `${item.aktivitas}_${cleanDate}`;
      if (!aktivitasHarianMap[key]) {
        aktivitasHarianMap[key] = {
          bulan: b,
          total: 0,
          aktivitas: item.aktivitas,
          tempat: item.tempat,
          date: item.date,
        };
      }
      aktivitasHarianMap[key].total += harga;
    });

    const maxPerBulan: Record<string, (typeof aktivitasHarianMap)[string]> = {};
    Object.values(aktivitasHarianMap).forEach((group) => {
      if (!maxPerBulan[group.bulan] || group.total > maxPerBulan[group.bulan].total) {
        maxPerBulan[group.bulan] = group;
      }
    });

    return Object.entries(bulanMap)
      .map(([bulan, d]) => ({
        bulan,
        total: d.total,
        items: d.items,
        days: d.days.size,
        maxGroup: maxPerBulan[bulan] || null,
      }))
      .sort((a, b) => MONTH_ORDER.indexOf(a.bulan) - MONTH_ORDER.indexOf(b.bulan));
  }, [filteredData]);

  const maxMonthlyTotal = useMemo(() => {
    if (analisisBulanan.length === 0) return 1;
    return Math.max(...analisisBulanan.map((b) => b.total), 1);
  }, [analisisBulanan]);

  // === 3. LEADERBOARD TOP 5 (MEMOIZED) ===
  const leaderboards = useMemo(() => {
    const computeTop5 = (key: keyof DataItem) => {
      const map: Record<string, number> = {};
      filteredData.forEach((item) => {
        const val = item[key];
        const harga = Number(item.harga) || 0;
        if (val) map[val] = (map[val] || 0) + harga;
      });
      return Object.entries(map)
        .map(([name, total]) => ({ name, total }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);
    };

    const topKategori = computeTop5("kategori");
    const topTempat = computeTop5("tempat");
    const topAktivitas = computeTop5("aktivitas");

    return {
      topKategori,
      topTempat,
      topAktivitas,
      maxKategori: topKategori[0]?.total || 1,
      maxTempat: topTempat[0]?.total || 1,
      maxAktivitas: topAktivitas[0]?.total || 1,
    };
  }, [filteredData]);

  // === 4. RASIO LIFESTYLE VS ESENSIAL ===
  const ratioAnalysis = useMemo(() => {
    let esensial = 0;
    let lifestyle = 0;

    // Kata kunci esensial diperketat agar tidak bias oleh belanja konsumtif
    const esensialKeywords = ["makan utama", "makanan", "transport", "bensin", "parkir", "tol", "kebutuhan pokok", "tagihan"];

    filteredData.forEach((item) => {
      const harga = Number(item.harga) || 0;
      const kategori = item.kategori.toLowerCase();
      const isEsensial = esensialKeywords.some((k) => kategori.includes(k));

      if (isEsensial) esensial += harga;
      else lifestyle += harga;
    });

    const total = esensial + lifestyle;
    const persenEsensial = total > 0 ? Math.round((esensial / total) * 100) : 0;
    const persenLifestyle = total > 0 ? 100 - persenEsensial : 0;

    return { esensial, lifestyle, total, persenEsensial, persenLifestyle };
  }, [filteredData]);

  // === 5. BREAKDOWN WEEKEND VS WEEKDAY ===
  const timeAnalysis = useMemo(() => {
    let weekendTotal = 0;
    let weekdayTotal = 0;

    filteredData.forEach((item) => {
      const harga = Number(item.harga) || 0;
      const cleanDate = normalizeDateKey(item.date);
      if (!cleanDate) return;

      // Parsing aman berbasis YYYY-MM-DD tanpa pergeseran timezone
      const [y, m, d] = cleanDate.split("-").map(Number);
      const day = new Date(y, m - 1, d).getDay();

      if (day === 0 || day === 6) weekendTotal += harga;
      else weekdayTotal += harga;
    });

    const total = weekendTotal + weekdayTotal;
    const weekdayPct = total > 0 ? Math.round((weekdayTotal / total) * 100) : 0;
    const weekendPct = total > 0 ? 100 - weekdayPct : 0;

    return { weekendTotal, weekdayTotal, weekdayPct, weekendPct };
  }, [filteredData]);

  if (isLoading) {
    return (
      <div className="flex h-full min-h-[60vh] flex-col items-center justify-center space-y-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
        <p className="text-sm font-medium text-slate-500">Menyiapkan data analitik...</p>
      </div>
    );
  }

  const ChevronIcon = ({ isOpen }: { isOpen: boolean }) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={2}
      stroke="currentColor"
      className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
    </svg>
  );

  // Kalkulasi keliling lingkaran SVG Donut Chart (r = 52 -> 2 * pi * 52 ≈ 326.7)
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const esensialStroke = (ratioAnalysis.persenEsensial / 100) * circumference;

  return (
    <div className="space-y-6 pb-12">
      {/* HEADER */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 text-white shadow-sm">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-6 w-6">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Executive Expense Analytics
            </h1>
            <p className="text-xs text-slate-500 sm:text-sm">
              Financial Intelligence & Spending Breakdown
            </p>
          </div>
        </div>

        {/* FILTER PERIODE BULAN */}
        <div className="flex items-center gap-2.5 self-start rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 sm:self-auto">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Periode</span>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-transparent text-sm font-semibold text-slate-800 outline-none cursor-pointer"
          >
            <option value="">Semua Bulan</option>
            {availableMonths.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 1. KARTU METRIK UTAMA */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:shadow-md">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Pengeluaran</p>
              <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {formatRupiah(metrics.totalPengeluaran)}
              </p>
            </div>
            <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="h-6 w-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
              </svg>
            </div>
          </div>
          <p className="mt-4 text-xs font-medium text-slate-400">
            {selectedMonth ? `Periode bulan ${selectedMonth}` : "Akumulasi seluruh periode"}
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:shadow-md">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Pertemuan</p>
              <div className="mt-2 flex items-baseline gap-2">
                <p className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  {metrics.totalPertemuan}
                </p>
                <span className="text-sm font-semibold text-slate-500">Hari</span>
              </div>
            </div>
            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="h-6 w-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
              </svg>
            </div>
          </div>
          <div className="mt-3.5 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {metrics.totalTransaksi} Item Transaksi
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:shadow-md">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Rata-Rata Harian</p>
              <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {formatRupiah(metrics.rataRataHarian)}
              </p>
            </div>
            <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="h-6 w-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" />
              </svg>
            </div>
          </div>
          <p className="mt-4 text-xs font-medium text-slate-400">Rata-rata pengeluaran per tanggal aktif</p>
        </div>
      </div>

      {/* 2 & 3. DONUT CHART (ESENSIAL VS LIFESTYLE) & STACKED BAR (WAKTU) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Card Donut Chart */}
        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <button
            onClick={() => toggleSection("esensial")}
            className="flex items-center justify-between p-6 text-left transition hover:bg-slate-50/70 rounded-t-2xl cursor-pointer"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">Proporsi Esensial vs Lifestyle</h2>
              <p className="text-xs text-slate-500">Distribusi alokasi kebutuhan pokok & hiburan</p>
            </div>
            <ChevronIcon isOpen={openSections.esensial} />
          </button>

          {openSections.esensial && (
            <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6 pt-2 sm:flex-row">
              {/* Pure Tailwind + SVG Donut Chart */}
              <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
                <svg className="h-full w-full -rotate-90 transform" viewBox="0 0 128 128">
                  {/* Track Background (Lifestyle / Rose) */}
                  <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    fill="transparent"
                    stroke="currentColor"
                    strokeWidth="16"
                    className="text-rose-500"
                  />
                  {/* Segment Esensial (Emerald) */}
                  <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    fill="transparent"
                    stroke="currentColor"
                    strokeWidth="16"
                    strokeDasharray={`${esensialStroke} ${circumference}`}
                    strokeLinecap="round"
                    className="text-emerald-500 transition-all duration-700 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Esensial</span>
                  <span className="text-xl font-extrabold text-slate-800">{ratioAnalysis.persenEsensial}%</span>
                </div>
              </div>

              {/* Legend & Detail */}
              <div className="w-full space-y-4">
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full bg-emerald-500" />
                      <span className="text-sm font-semibold text-slate-700">Esensial</span>
                    </div>
                    <span className="text-sm font-bold text-emerald-700">{ratioAnalysis.persenEsensial}%</span>
                  </div>
                  <p className="mt-1 pl-5 text-sm font-bold text-slate-900">{formatRupiah(ratioAnalysis.esensial)}</p>
                </div>

                <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full bg-rose-500" />
                      <span className="text-sm font-semibold text-slate-700">Lifestyle & Hiburan</span>
                    </div>
                    <span className="text-sm font-bold text-rose-700">{ratioAnalysis.persenLifestyle}%</span>
                  </div>
                  <p className="mt-1 pl-5 text-sm font-bold text-slate-900">{formatRupiah(ratioAnalysis.lifestyle)}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Card Segmented Bar Perilaku Waktu */}
        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <button
            onClick={() => toggleSection("perilaku")}
            className="flex items-center justify-between p-6 text-left transition hover:bg-slate-50/70 rounded-t-2xl cursor-pointer"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">Perilaku Belanja (Waktu)</h2>
              <p className="text-xs text-slate-500">Perbandingan intensitas transaksi Weekday vs Weekend</p>
            </div>
            <ChevronIcon isOpen={openSections.perilaku} />
          </button>

          {openSections.perilaku && (
            <div className="flex flex-1 flex-col justify-center space-y-6 p-6 pt-2">
              {/* Single Stacked Comparison Bar */}
              <div>
                <div className="mb-2 flex justify-between text-xs font-bold">
                  <span className="text-blue-600">Weekday ({timeAnalysis.weekdayPct}%)</span>
                  <span className="text-orange-600">Weekend ({timeAnalysis.weekendPct}%)</span>
                </div>
                <div className="flex h-5 w-full overflow-hidden rounded-full bg-slate-100 p-0.5">
                  <div
                    className="h-full rounded-l-full bg-blue-500 transition-all duration-700"
                    style={{ width: `${timeAnalysis.weekdayPct}%` }}
                  />
                  <div
                    className="h-full rounded-r-full bg-orange-500 transition-all duration-700"
                    style={{ width: `${timeAnalysis.weekendPct}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                    <span className="text-xs font-semibold text-slate-500">Senin – Jumat</span>
                  </div>
                  <p className="mt-1.5 text-base font-bold text-slate-900">
                    {formatRupiah(timeAnalysis.weekdayTotal)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
                    <span className="text-xs font-semibold text-slate-500">Sabtu – Minggu</span>
                  </div>
                  <p className="mt-1.5 text-base font-bold text-slate-900">
                    {formatRupiah(timeAnalysis.weekendTotal)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4 & 5. VERTICAL COLUMN CHART (TREN BULANAN) & PENGELUARAN TERBESAR */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Vertical Bar Chart dengan Tailwind */}
        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <button
            onClick={() => toggleSection("tren")}
            className="flex items-center justify-between p-6 text-left transition hover:bg-slate-50/70 rounded-t-2xl cursor-pointer"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">Grafik Tren Pengeluaran Bulanan</h2>
              <p className="text-xs text-slate-500">Arahkan kursor pada batang grafik untuk detail</p>
            </div>
            <ChevronIcon isOpen={openSections.tren} />
          </button>

          {openSections.tren && (
            <div className="flex flex-1 flex-col justify-end p-6 pt-4">
              {analisisBulanan.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-400">Belum ada data transaksi.</p>
              ) : (
                <div className="relative mt-6">
                  {/* Garis Bantu Horizontal (Gridlines) */}
                  <div className="pointer-events-none absolute inset-0 flex flex-col justify-between pb-8">
                    <div className="border-b border-dashed border-slate-200" />
                    <div className="border-b border-dashed border-slate-200" />
                    <div className="border-b border-dashed border-slate-200" />
                    <div className="border-b border-slate-300" />
                  </div>

                  {/* Batang Grafik Vertikal */}
                  <div className="relative z-10 flex h-56 items-end justify-around gap-2 pt-8">
                    {analisisBulanan.map((item) => {
                      const heightPct = Math.max((item.total / maxMonthlyTotal) * 100, 6);
                      const isHovered = hoveredMonth === item.bulan;

                      return (
                        <div
                          key={item.bulan}
                          onMouseEnter={() => setHoveredMonth(item.bulan)}
                          onMouseLeave={() => setHoveredMonth(null)}
                          className="group relative flex h-full flex-1 flex-col items-center justify-end"
                        >
                          {/* Floating Tooltip */}
                          <div
                            className={`pointer-events-none absolute -top-9 z-20 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg transition-all duration-150 ${
                              isHovered ? "opacity-100 -translate-y-1" : "opacity-0 translate-y-1"
                            }`}
                          >
                            {formatRupiah(item.total)} ({item.days} hr)
                          </div>

                          {/* Label Nominal Singkat di Atas Batang */}
                          <span className="mb-1.5 text-[10px] font-semibold text-slate-500">
                            {formatCompactRupiah(item.total)}
                          </span>

                          {/* Bar Column */}
                          <div className="flex h-40 w-full max-w-[44px] items-end justify-center">
                            <div
                              style={{ height: `${heightPct}%` }}
                              className={`w-full rounded-t-lg transition-all duration-500 ${
                                isHovered
                                  ? "bg-indigo-600 shadow-md shadow-indigo-200"
                                  : "bg-gradient-to-t from-indigo-500 to-indigo-400"
                              }`}
                            />
                          </div>

                          {/* Label Bulan */}
                          <span className="mt-2.5 text-xs font-bold text-slate-600">
                            {item.bulan.slice(0, 3)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pengeluaran Terbesar Per Bulan */}
        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <button
            onClick={() => toggleSection("terbesar")}
            className="flex items-center justify-between p-6 text-left transition hover:bg-slate-50/70 rounded-t-2xl cursor-pointer"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">Pengeluaran Terbesar Per Bulan</h2>
              <p className="text-xs text-slate-500">Akumulasi aktivitas harian tertinggi tiap bulan</p>
            </div>
            <ChevronIcon isOpen={openSections.terbesar} />
          </button>

          {openSections.terbesar && (
            <div className="max-h-80 space-y-3 overflow-y-auto p-6 pt-2">
              {analisisBulanan.map(
                (item) =>
                  item.maxGroup && (
                    <div
                      key={item.bulan}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-4 transition hover:border-indigo-200 hover:bg-indigo-50/30"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                            {item.bulan}
                          </span>
                          <span className="text-xs text-slate-400">{formatDate(item.maxGroup.date)}</span>
                        </div>
                        <p className="text-sm font-bold text-slate-800">{item.maxGroup.aktivitas}</p>
                        <p className="text-xs text-slate-500">{item.maxGroup.tempat}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-extrabold text-indigo-600">
                          {formatRupiah(item.maxGroup.total)}
                        </span>
                      </div>
                    </div>
                  )
              )}
            </div>
          )}
        </div>
      </div>

      {/* 6. LEADERBOARD TOP 5 */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {[
          {
            title: "Top 5 Kategori",
            items: leaderboards.topKategori,
            max: leaderboards.maxKategori,
            barColor: "bg-indigo-600",
            textColor: "text-indigo-600",
          },
          {
            title: "Top 5 Tempat Terfavorit",
            items: leaderboards.topTempat,
            max: leaderboards.maxTempat,
            barColor: "bg-emerald-500",
            textColor: "text-emerald-600",
          },
          {
            title: "Top 5 Aktivitas Termahal",
            items: leaderboards.topAktivitas,
            max: leaderboards.maxAktivitas,
            barColor: "bg-rose-500",
            textColor: "text-rose-600",
          },
        ].map((board) => (
          <div key={board.title} className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h2 className="mb-5 text-base font-bold text-slate-900">{board.title}</h2>
            <div className="space-y-4">
              {board.items.map((item, idx) => {
                const badgeStyle =
                  idx === 0
                    ? "bg-amber-100 text-amber-700"
                    : idx === 1
                    ? "bg-slate-200 text-slate-700"
                    : idx === 2
                    ? "bg-orange-100 text-orange-700"
                    : "bg-slate-100 text-slate-500";

                return (
                  <div key={item.name}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2 truncate">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${badgeStyle}`}
                        >
                          {idx + 1}
                        </span>
                        <span className="truncate font-semibold text-slate-700" title={item.name}>
                          {item.name}
                        </span>
                      </div>
                      <span className={`shrink-0 text-xs font-bold ${board.textColor}`}>
                        {formatRupiah(item.total)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${board.barColor} transition-all duration-500`}
                        style={{ width: `${(item.total / board.max) * 100}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}