import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Database, Moon, Search, Sun, X } from 'lucide-react';
import type { SearchFilterMode, VoterRecord } from './types/voter';
import { filterVoters, normalizeVoterList, toBengaliDigits } from './utils/search';
import {
  clearOfflineDataset,
  loadOfflineDataset,
  saveOfflineDataset,
} from './utils/offlineDb';
import { VoterCard } from './components/VoterCard';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineBanner } from './components/OfflineBanner';
import { AdminDataModal } from './components/AdminDataModal';
import { OneTimePdfUpload } from './components/OneTimePdfUpload';
import { useOnlineStatus } from './hooks/useOnlineStatus';

const PAGE_SIZE = 60;
const THEME_STORAGE_KEY = 'voter_theme_v1';

const FILTER_OPTIONS: Array<{ id: SearchFilterMode; label: string }> = [
  { id: 'all', label: 'সব' },
  { id: 'word', label: 'নাম/শব্দ' },
  { id: 'number', label: 'সংখ্যা/ভোটার নং' },
];

export default function App() {
  const isOnline = useOnlineStatus();
  const [isHydrating, setIsHydrating] = useState(true);
  const [rawVoters, setRawVoters] = useState<VoterRecord[]>([]);
  const [sourceLabel, setSourceLabel] = useState('');

  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<SearchFilterMode>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage failures in restricted contexts
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0f172a' : '#0f766e');
    }
  }, [isDark]);

  useEffect(() => {
    let active = true;
    loadOfflineDataset()
      .then((stored) => {
        if (!active || !stored) return;
        if (stored.voters.length === 0) {
          setRawVoters([]);
          setSourceLabel('');
        } else {
          setRawVoters(stored.voters);
          setSourceLabel(stored.sourceLabel || 'অফলাইনে সংরক্ষিত তালিকা');
        }
      })
      .finally(() => {
        if (active) setIsHydrating(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 360);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const normalizedVoters = useMemo(() => normalizeVoterList(rawVoters), [rawVoters]);

  const hasActiveQuery = query.trim().length > 0;

  const filteredVoters = useMemo(
    () => (hasActiveQuery ? filterVoters(normalizedVoters, query, filterMode) : []),
    [normalizedVoters, query, filterMode, hasActiveQuery]
  );

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, filterMode, rawVoters]);

  const visibleVoters = useMemo(
    () => filteredVoters.slice(0, visibleCount),
    [filteredVoters, visibleCount]
  );
  const remainingCount = Math.max(0, filteredVoters.length - visibleVoters.length);

  const handleOneTimePdfComplete = async (records: VoterRecord[], fileName: string) => {
    await saveOfflineDataset(records, fileName);
    setRawVoters(records);
    setSourceLabel(fileName);
    setQuery('');
    setFilterMode('all');
  };

  const handleClearAllData = async () => {
    await clearOfflineDataset();
    setRawVoters([]);
    setSourceLabel('');
    setQuery('');
    setFilterMode('all');
  };

  const handleClearSearch = () => {
    setQuery('');
    searchInputRef.current?.focus();
  };

  const scrollToTopAndFocus = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    searchInputRef.current?.focus();
  };

  const hasData = rawVoters.length > 0;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              scrollToTopAndFocus();
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            Voter list by Naem
          </a>

          {hasData ? (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
              <a
                href="#voter-list"
                className="hover:text-teal-800 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0"
              >
                ভোটার তালিকা
              </a>
              <a
                href="#offline-info"
                className="hover:text-teal-800 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0"
              >
                অফলাইন সুবিধা
              </a>
            </nav>
          ) : (
            <div className="hidden md:block" />
          )}

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'লাইট থিম চালু করুন' : 'ডার্ক থিম চালু করুন'}
              aria-pressed={isDark}
              title={isDark ? 'লাইট থিম' : 'ডার্ক থিম'}
              className="min-h-[40px] px-2.5 sm:px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400"
            >
              {isDark ? (
                <>
                  <Sun className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true" />
                  <span className="hidden sm:inline">লাইট</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 shrink-0 text-slate-600" aria-hidden="true" />
                  <span className="hidden sm:inline">ডার্ক</span>
                </>
              )}
            </button>
            <PWAInstallButton />
            {hasData && (
              <button
                type="button"
                onClick={() => setIsBackupOpen(true)}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400"
              >
                <Database className="w-3.5 h-3.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <span>অফলাইন ব্যাকআপ</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8">
        {isHydrating ? (
          <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
            সংরক্ষিত তথ্য লোড হচ্ছে...
          </div>
        ) : !hasData ? (
          <OneTimePdfUpload onComplete={handleOneTimePdfComplete} />
        ) : (
          <>
            <section aria-label="ভোটার অনুসন্ধান ও ফিল্টার" className="max-w-3xl">
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight text-balance">
                Voter list by Naem
              </h1>
              <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-300">
                বাংলা বা ইংরেজি সংখ্যায় নাম, ভোটার নম্বর, পিতা/মাতা, জন্মতারিখ বা ঠিকানা লিখে সাথে সাথে খুঁজুন।
              </p>

              <div className="mt-4 relative">
                <Search
                  className="w-5 h-5 text-slate-400 dark:text-slate-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  id="voter-search-input"
                  type="search"
                  inputMode="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="যেকোনো নাম, ভোটার নং, পিতা/মাতার নাম, জন্মতারিখ বা ঠিকানা লিখুন..."
                  aria-label="ভোটার তথ্য খুঁজুন"
                  className="w-full min-h-[52px] sm:min-h-[56px] rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-12 pr-12 text-base sm:text-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-xs focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none focus:ring-3 focus:ring-teal-700/15 dark:focus:ring-teal-500/25 transition-shadow"
                />
                {hasActiveQuery && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="সার্চ মুছুন"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>

              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
                <div
                  role="group"
                  aria-label="সার্চ ফিল্টার"
                  className="inline-flex flex-wrap sm:flex-nowrap items-center gap-1 p-1 rounded-xl bg-slate-200/75 dark:bg-slate-800"
                >
                  {FILTER_OPTIONS.map((option) => {
                    const active = filterMode === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setFilterMode(option.id)}
                        aria-pressed={active}
                        className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 ${
                          active
                            ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-3 text-xs sm:text-sm text-slate-600 dark:text-slate-400 tabular-nums">
                  <span>
                    {hasActiveQuery ? (
                      <>
                        মোট <strong className="text-slate-900 dark:text-slate-100">{toBengaliDigits(normalizedVoters.length)}</strong>টি তথ্যের মধ্যে{' '}
                        <strong className="text-teal-800 dark:text-teal-400">{toBengaliDigits(filteredVoters.length)}</strong>টি মিল পাওয়া গেছে
                      </>
                    ) : (
                      <>
                        মোট <strong className="text-slate-900 dark:text-slate-100">{toBengaliDigits(normalizedVoters.length)}</strong>টি ভোটার তথ্য সংরক্ষিত
                      </>
                    )}
                  </span>

                  {hasActiveQuery && (
                    <>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={handleClearSearch}
                        className="text-teal-800 dark:text-teal-400 font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        সার্চ মুছুন
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span>{sourceLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{isOnline ? 'অফলাইন রেডি (অনলাইন)' : 'অফলাইন মোড সক্রিয়'}</span>
              </div>
            </section>

            <section id="voter-list" aria-label="ফলাফল" className="mt-6">
              {!hasActiveQuery ? (
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 sm:p-10 text-center max-w-xl">
                  <p className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
                    তথ্য খুঁজতে উপরের সার্চ বক্সে লিখুন
                  </p>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    নাম, ভোটার নম্বর, পিতা/মাতার নাম, এলাকা বা জন্মতারিখ লিখে সার্চ করলে কেবল মিলে যাওয়া ব্যক্তির তথ্যই এখানে দেখা যাবে।
                  </p>
                </div>
              ) : filteredVoters.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                    {visibleVoters.map((voter) => (
                      <VoterCard
                        key={voter.id}
                        voter={voter}
                        query={query}
                        filterMode={filterMode}
                      />
                    ))}
                  </div>

                  {remainingCount > 0 && (
                    <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3 text-center">
                      <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                        {toBengaliDigits(filteredVoters.length)}টির মধ্যে{' '}
                        {toBengaliDigits(visibleVoters.length)}টি প্রদর্শিত হচ্ছে
                      </span>
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                          className="min-h-[44px] px-5 py-2 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors cursor-pointer"
                        >
                          আরও {toBengaliDigits(Math.min(PAGE_SIZE, remainingCount))}টি দেখুন
                        </button>
                        {remainingCount > PAGE_SIZE && (
                          <button
                            type="button"
                            onClick={() => setVisibleCount(filteredVoters.length)}
                            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            বাকি সব ({toBengaliDigits(remainingCount)})
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 sm:p-12 text-center max-w-xl mx-auto">
                  <p className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
                    “{query}” এর জন্য কোনো তথ্য পাওয়া যায়নি
                  </p>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    বানান যাচাই করুন অথবা ফিল্টার পরিবর্তন করে “সব” নির্বাচন করে আবার চেষ্টা করুন।
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    {filterMode !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setFilterMode('all')}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors cursor-pointer"
                      >
                        “সব” ফিল্টারে খুঁজুন
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      সার্চ মুছে ফেলুন
                    </button>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer id="offline-info" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          <p>
            আপলোড করা ভোটার তালিকা ডিভাইসে সংরক্ষিত থাকে এবং ইন্টারনেট ছাড়াই সম্পূর্ণ অফলাইনে চলে।
          </p>
          {hasData && (
            <button
              type="button"
              onClick={() => setIsBackupOpen(true)}
              className="text-teal-800 dark:text-teal-400 font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              অফলাইন HTML ডাউনলোড বা ডাটা ম্যানেজ
            </button>
          )}
        </div>
      </footer>

      {hasData && showBackToTop && (
        <button
          type="button"
          onClick={scrollToTopAndFocus}
          aria-label="সার্চ বক্সে ফিরে যান"
          className="fixed bottom-4 right-4 z-30 min-h-[44px] min-w-[44px] px-3.5 rounded-full bg-slate-900 dark:bg-slate-800 border border-transparent dark:border-slate-700 text-white shadow-lg inline-flex items-center gap-1.5 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <ArrowUp className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">উপরে</span>
        </button>
      )}

      <OfflineBanner />

      <AdminDataModal
        isOpen={isBackupOpen}
        onClose={() => setIsBackupOpen(false)}
        voters={rawVoters}
        sourceLabel={sourceLabel}
        onClearAllData={handleClearAllData}
      />
    </div>
  );
}
