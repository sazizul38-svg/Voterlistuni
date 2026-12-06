import React, { useState } from 'react';
import { Check, Download, Trash2, X } from 'lucide-react';
import type { VoterRecord } from '../types/voter';
import { buildStandaloneOfflineHtml, triggerFileDownload } from '../utils/exportSingleHtml';
import { toBengaliDigits } from '../utils/search';

interface AdminDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  voters: VoterRecord[];
  sourceLabel: string;
  onClearAllData: () => Promise<void>;
}

export const AdminDataModal: React.FC<AdminDataModalProps> = ({
  isOpen,
  onClose,
  voters,
  sourceLabel,
  onClearAllData,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  if (!isOpen) return null;

  const handleClose = () => {
    setConfirmClear(false);
    setStatusMsg('');
    onClose();
  };

  const handleDownloadSingleHtml = () => {
    const htmlContent = buildStandaloneOfflineHtml(voters);
    triggerFileDownload('voter-list-offline.html', htmlContent, 'text/html;charset=utf-8');
    setStatusMsg('সিঙ্গেল অফলাইন HTML ফাইল ডাউনলোড শুরু হয়েছে।');
  };

  const handleDownloadJson = () => {
    const formatted = JSON.stringify(voters, null, 2);
    triggerFileDownload('voters.json', formatted, 'application/json;charset=utf-8');
    setStatusMsg('voters.json ফাইল ডাউনলোড শুরু হয়েছে।');
  };

  const handleConfirmClear = async () => {
    await onClearAllData();
    setConfirmClear(false);
    setStatusMsg('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="backup-modal-title" className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50">
              অফলাইন ব্যাকআপ ও ডাটা ম্যানেজ
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums">
              সংরক্ষিত তালিকা: <strong className="text-slate-800 dark:text-slate-200">{sourceLabel || 'অফলাইনে সংরক্ষিত তালিকা'}</strong> ({toBengaliDigits(voters.length)} জন)
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="বন্ধ করুন"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            অফলাইন অ্যাপ ইনস্টল ও ডাটা ব্যাকআপ
          </h3>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <strong>Voter list by Naem</strong>-এর সব ভোটার ডাটা ডিভাইসে অফলাইনের জন্য সংরক্ষিত আছে। Android Chrome-এ এই পেজটি খুলে মেনু থেকে <strong>Install app</strong> করলে সরাসরি মোবাইল অ্যাপ (WebAPK) হিসেবে ইনস্টল হবে, অথবা নিচ থেকে ডাটা সহ সিঙ্গেল অফলাইন HTML ডাউনলোড করতে পারেন।
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleDownloadSingleHtml}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 dark:bg-teal-600 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:bg-teal-800 dark:hover:bg-teal-700 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>সিঙ্গেল অফলাইন HTML</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>voters.json</span>
            </button>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            নতুন PDF আপলোড বা তালিকা রিসেট
          </h3>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            অন্য কোনো PDF আপলোড করতে চাইলে বর্তমান তালিকা মুছে এককালীন PDF আপলোড স্ক্রিনে যেতে পারেন।
          </p>

          {!confirmClear ? (
            <div className="mt-3 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-300 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:bg-red-100 dark:hover:bg-red-950/80 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>ডাটা মুছে নতুন PDF আপলোড</span>
              </button>
            </div>
          ) : (
            <div className="mt-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 p-3.5 space-y-2.5">
              <p className="text-xs font-semibold text-red-900 dark:text-red-200">
                নিশ্চিত? এতে বর্তমান {toBengaliDigits(voters.length)}টি ভোটারের তালিকা সরে গিয়ে নতুন PDF আপলোড স্ক্রিন আসবে।
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleConfirmClear}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 cursor-pointer"
                >
                  হ্যাঁ, মুছে ফেলুন
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                >
                  বাতিল
                </button>
              </div>
            </div>
          )}
        </div>

        {statusMsg && (
          <p
            className="mt-4 text-xs sm:text-sm font-medium text-teal-900 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-xl px-3.5 py-2.5 flex items-center gap-2"
            role="status"
          >
            <Check className="w-4 h-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>{statusMsg}</span>
          </p>
        )}
      </div>
    </div>
  );
};
