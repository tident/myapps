"use client";

import { useState } from "react";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import Footer from "./Footer";

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar */}
      <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />
      
      {/* Area Kanan */}
      <div className="flex flex-1 flex-col h-full min-w-0">
        
        {/* Navbar */}
        <Navbar onMenuClick={() => setIsSidebarOpen(true)} />
        
        {/* Konten Utama (Bisa di-scroll) */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>

        {/* FOOTER FIX DI BAWAH (Tidak ikut scroll) */}
        <footer className="flex h-[49px] shrink-0 items-center justify-center border-t border-slate-200 bg-white text-xs text-slate-500">
          <Footer />
        </footer>
      </div>
    </div>
  );
}