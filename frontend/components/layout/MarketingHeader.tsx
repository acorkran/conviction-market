"use client";

import Link from "next/link";
import Image from "next/image";

export function MarketingHeader() {
  return (
    <header className="border-b border-gray-800 bg-gray-900/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-3">
            <Image src="/logo.png" alt="Verum" width={36} height={36} className="rounded-full" />
            <span className="text-xl font-bold text-white">Verum</span>
            <span className="text-xs text-gray-500 font-mono hidden sm:inline">conviction market</span>
          </Link>

          {/* Right side */}
          <div className="flex items-center gap-4">
            {/* Enter App CTA */}
            <a
              href="https://app.verum.cx"
              className="px-4 sm:px-5 py-2.5 sm:py-2 bg-white text-black rounded-lg font-medium hover:bg-gray-200 transition flex items-center gap-2 min-h-[44px] text-sm sm:text-base"
            >
              Enter
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}
