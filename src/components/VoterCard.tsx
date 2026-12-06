import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { NormalizedVoter, SearchFilterMode } from '../types/voter';
import { formatVoterForCopy } from '../utils/search';
import { HighlightText } from './HighlightText';

interface VoterCardProps {
  voter: NormalizedVoter;
  query: string;
  filterMode: SearchFilterMode;
}

export const VoterCard: React.FC<VoterCardProps> = ({ voter, query, filterMode }) => {
  const [copied, setCopied] = useState(false);

  const highlightWord = filterMode === 'all' || filterMode === 'word';
  const highlightNumber = filterMode === 'all' || filterMode === 'number';

  const handleCopy = async () => {
    const formatted = formatVoterForCopy(voter);
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = formatted;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  return (
    <article className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-colors hover:border-slate-300 dark:hover:border-slate-700">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              <span>
                ক্রমিক{' '}
                <HighlightText
                  text={voter.serialNumber}
                  query={query}
                  highlightEnabled={highlightNumber}
                />
              </span>
              <span aria-hidden="true">·</span>
              <span>
                পৃষ্ঠা{' '}
                <HighlightText
                  text={voter.pageLabel}
                  query={query}
                  highlightEnabled={highlightNumber}
                />
              </span>
              {voter.area && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    <HighlightText
                      text={voter.area}
                      query={query}
                      highlightEnabled={highlightWord || highlightNumber}
                    />
                  </span>
                </>
              )}
              {voter.gender && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    <HighlightText
                      text={voter.gender}
                      query={query}
                      highlightEnabled={highlightWord}
                    />
                  </span>
                </>
              )}
            </div>

            {voter.isMigrated ? (
              <h2 className="mt-1.5 text-lg font-bold text-amber-800 dark:text-amber-300 leading-snug">
                <HighlightText
                  text={voter.statusNote}
                  query={query}
                  highlightEnabled={highlightWord}
                />
              </h2>
            ) : (
              <h2 className="mt-1.5 text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50 leading-snug break-words">
                <HighlightText
                  text={voter.name}
                  query={query}
                  highlightEnabled={highlightWord}
                />
              </h2>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            aria-label={`${voter.name || voter.serialNumber} এর তথ্য কপি করুন`}
            className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 cursor-pointer ${
              copied
                ? 'bg-teal-700 dark:bg-teal-600 border-teal-700 dark:border-teal-600 text-white'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>কপি হয়েছে</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>কপি</span>
              </>
            )}
          </button>
        </div>

        {!voter.isMigrated && (
          <>
            <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">ভোটার নং</span>
              <span className="text-sm sm:text-base font-bold text-teal-800 dark:text-teal-400 tabular-nums tracking-wide text-right break-all">
                <HighlightText
                  text={voter.voterNo}
                  query={query}
                  highlightEnabled={highlightNumber}
                />
              </span>
            </div>

            <dl className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-slate-400">পিতার নাম</dt>
                <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-200 break-words">
                  <HighlightText
                    text={voter.father}
                    query={query}
                    highlightEnabled={highlightWord}
                  />
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-slate-400">মাতার নাম</dt>
                <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-200 break-words">
                  <HighlightText
                    text={voter.mother}
                    query={query}
                    highlightEnabled={highlightWord}
                  />
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-slate-400">পেশা</dt>
                <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-200 break-words">
                  <HighlightText
                    text={voter.occupation}
                    query={query}
                    highlightEnabled={highlightWord}
                  />
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-slate-400">জন্ম তারিখ</dt>
                <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-200 tabular-nums break-words">
                  <HighlightText
                    text={voter.dob}
                    query={query}
                    highlightEnabled={highlightNumber}
                  />
                </dd>
              </div>

              <div className="col-span-2 min-w-0 pt-1 border-t border-slate-100/80 dark:border-slate-800/80">
                <dt className="text-xs text-slate-500 dark:text-slate-400">ঠিকানা</dt>
                <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-200 break-words">
                  <HighlightText
                    text={voter.address}
                    query={query}
                    highlightEnabled={highlightWord}
                  />
                </dd>
              </div>
            </dl>
          </>
        )}

        {voter.isMigrated && (
          <p className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-600 dark:text-slate-300">
            এই ক্রমিকের ভোটারের তথ্য চূড়ান্ত তালিকায় “{voter.statusNote}” হিসেবে চিহ্নিত রয়েছে।
          </p>
        )}
      </div>
    </article>
  );
};
