import React, { useRef, useState } from 'react';
import { FileUp, Loader2, WifiOff } from 'lucide-react';
import type { VoterRecord } from '../types/voter';
import { parseVoterPdfOnline, type PdfParseProgress } from '../utils/pdfChunker';
import { toBengaliDigits } from '../utils/search';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface OneTimePdfUploadProps {
  onComplete: (voters: VoterRecord[], fileName: string) => Promise<void>;
}

export const OneTimePdfUpload: React.FC<OneTimePdfUploadProps> = ({ onComplete }) => {
  const isOnline = useOnlineStatus();
  const [isParsing, setIsParsing] = useState(false);
  const [progress, setProgress] = useState<PdfParseProgress | null>(null);
  const [fileName, setFileName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorMsg('');

    if (!isOnline) {
      setErrorMsg('ইন্টারনেট সংযোগ নেই। একবার পিডিএফ আপলোড করতে অনুগ্রহ করে ইন্টারনেট চালু করুন।');
      return;
    }

    if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('অনুগ্রহ করে একটি সঠিক PDF ফাইল নির্বাচন করুন।');
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsParsing(true);
    setFileName(file.name);
    setProgress({
      processedPages: 0,
      totalPages: 0,
      currentRangeLabel: '১',
      extractedCount: 0,
    });

    try {
      const extracted = await parseVoterPdfOnline(
        file,
        (nextProgress) => setProgress(nextProgress),
        controller.signal
      );

      if (extracted.length === 0) {
        setErrorMsg('পিডিএফ থেকে কোনো ভোটার তথ্য পাওয়া যায়নি। সঠিক ভোটার তালিকার PDF দিয়ে আবার চেষ্টা করুন।');
        return;
      }

      await onComplete(extracted, file.name);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setErrorMsg('পিডিএফ আপলোড বাতিল করা হয়েছে।');
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'পিডিএফ পড়তে সমস্যা হয়েছে। ইন্টারনেট সংযোগ যাচাই করে আবার চেষ্টা করুন।'
        );
      }
    } finally {
      setIsParsing(false);
      abortControllerRef.current = null;
    }
  };

  const progressPercent =
    progress && progress.totalPages > 0
      ? Math.round((progress.processedPages / progress.totalPages) * 100)
      : 0;

  return (
    <section
      aria-label="এককালীন পিডিএফ আপলোড"
      className="max-w-xl mx-auto mt-6 sm:mt-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs"
    >
      <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 tracking-tight text-balance">
        এককালীন ভোটার তালিকা PDF আপলোড
      </h1>
      <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
        প্রথমবার ইন্টারনেট সংযোগ থাকা অবস্থায় ভোটার তালিকার PDF ফাইল আপলোড করুন। একবার পড়া সম্পন্ন হলে সমস্ত তথ্য এই ডিভাইসে স্থায়ীভাবে সেভ হয়ে যাবে এবং পরবর্তীতে নেট ছাড়াই অফলাইনে ব্যবহার করতে পারবেন।
      </p>

      {!isOnline && (
        <div
          role="status"
          className="mt-5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200"
        >
          <WifiOff className="w-5 h-5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
          <span>
            এই মুহূর্তে ইন্টারনেট সংযোগ নেই। প্রথমবার PDF আপলোড করার জন্য ইন্টারনেট সংযোগ প্রয়োজন। নেট চালু করলে এখানেই ফাইল আপলোড করতে পারবেন।
          </span>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleFileChange}
        disabled={!isOnline || isParsing}
        className="hidden"
        id="one-time-pdf-input"
      />

      <div className="mt-6">
        {!isParsing ? (
          <button
            type="button"
            disabled={!isOnline}
            onClick={() => fileInputRef.current?.click()}
            className={`w-full min-h-[156px] rounded-2xl border-2 border-dashed p-6 flex flex-col items-center justify-center gap-3 text-center transition-colors ${
              isOnline
                ? 'border-teal-700/40 dark:border-teal-500/40 bg-teal-50/40 dark:bg-teal-950/30 hover:bg-teal-50/80 dark:hover:bg-teal-950/50 text-slate-900 dark:text-slate-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 cursor-not-allowed'
            }`}
          >
            <span className="w-12 h-12 rounded-2xl bg-teal-700 dark:bg-teal-600 text-white flex items-center justify-center">
              <FileUp className="w-6 h-6" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-base font-bold">
                ভোটার তালিকার PDF নির্বাচন করুন
              </span>
              <span className="block mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                একবার আপলোড করলেই হবে · বাংলা ও ইংরেজি সংখ্যায় সার্চযোগ্য
              </span>
            </div>
          </button>
        ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Loader2
                  className="w-5 h-5 text-teal-700 dark:text-teal-400 animate-spin shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{fileName}</p>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                    {progress && progress.totalPages > 0
                      ? `পৃষ্ঠা ${toBengaliDigits(progress.currentRangeLabel)} পড়া হচ্ছে · মোট ${toBengaliDigits(progress.totalPages)} পৃষ্ঠার মধ্যে ${toBengaliDigits(progress.processedPages)} সম্পন্ন (${toBengaliDigits(progress.extractedCount)} জন পাওয়া গেছে)`
                      : 'পিডিএফ ফাইল প্রস্তুত করা হচ্ছে...'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => abortControllerRef.current?.abort()}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 shrink-0 cursor-pointer"
              >
                বাতিল
              </button>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full bg-teal-700 dark:bg-teal-500 transition-all duration-200"
                style={{ width: `${Math.max(8, progressPercent)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <p
          role="alert"
          className="mt-4 text-xs sm:text-sm font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 rounded-xl px-4 py-3"
        >
          {errorMsg}
        </p>
      )}
    </section>
  );
};
