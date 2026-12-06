import { PDFDocument } from 'pdf-lib';
import type { VoterRecord } from '../types/voter';

const PAGES_PER_CHUNK = 1;
const REQUEST_TIMEOUT_MS = 75_000;

export interface PdfParseProgress {
  processedPages: number;
  totalPages: number;
  currentRangeLabel: string;
  extractedCount: number;
}

function bytesToBase64(bytes: Uint8Array): Promise<string> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
      type: 'application/pdf',
    });
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('ফাইল রূপান্তর ব্যর্থ হয়েছে।'));
    reader.readAsDataURL(blob);
  });
}

async function sendChunkToServer(
  pdfBase64: string,
  startPage: number,
  endPage: number,
  userSignal?: AbortSignal
): Promise<VoterRecord[]> {
  const timeoutController = new AbortController();
  const timeoutId = window.setTimeout(() => timeoutController.abort(), REQUEST_TIMEOUT_MS);

  const onUserAbort = () => timeoutController.abort();
  if (userSignal) {
    if (userSignal.aborted) {
      window.clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    userSignal.addEventListener('abort', onUserAbort, { once: true });
  }

  try {
    const response = await fetch('/api/parse-pdf', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        pdfBase64,
        startPage,
        endPage,
      }),
      signal: timeoutController.signal,
    });

    const payload = (await response.json().catch(() => ({}))) as {
      voters?: VoterRecord[];
      error?: string;
    };

    if (!response.ok) {
      throw new Error(payload.error || `সার্ভার ত্রুটি (${response.status})`);
    }

    return Array.isArray(payload.voters) ? payload.voters : [];
  } catch (err) {
    if (userSignal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        `পৃষ্ঠা ${startPage} পড়তে নির্ধারিত সময়ের বেশি লাগছে। ইন্টারনেট সংযোগ যাচাই করে আবার চেষ্টা করুন।`
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
    userSignal?.removeEventListener('abort', onUserAbort);
  }
}

export async function parseVoterPdfOnline(
  file: File,
  onProgress: (progress: PdfParseProgress) => void,
  signal?: AbortSignal
): Promise<VoterRecord[]> {
  if (!navigator.onLine) {
    throw new Error('অফলাইন অবস্থায় নতুন পিডিএফ পড়া যাবে না। অনুগ্রহ করে ইন্টারনেট সংযোগ চালু করুন।');
  }

  // Allow React to paint the loading state before reading & parsing PDF bytes
  await new Promise((resolve) => window.setTimeout(resolve, 20));

  const buffer = await file.arrayBuffer();
  let srcDoc: PDFDocument | null = null;

  try {
    srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  } catch {
    srcDoc = null;
  }

  if (!srcDoc) {
    if (buffer.byteLength > 12 * 1024 * 1024) {
      throw new Error('এই PDF ফাইলটি সরাসরি ভাগ করা যায়নি এবং আকার ১২ মেগাবাইটের বেশি।');
    }
    onProgress({
      processedPages: 0,
      totalPages: 1,
      currentRangeLabel: '১',
      extractedCount: 0,
    });
    const fullBase64 = await bytesToBase64(new Uint8Array(buffer));
    const voters = await sendChunkToServer(fullBase64, 1, 1, signal);
    onProgress({
      processedPages: 1,
      totalPages: 1,
      currentRangeLabel: '১',
      extractedCount: voters.length,
    });
    return voters;
  }

  const totalPages = srcDoc.getPageCount();
  if (totalPages === 0) {
    throw new Error('পিডিএফ ফাইলে কোনো পৃষ্ঠা পাওয়া যায়নি।');
  }

  const allVoters: VoterRecord[] = [];

  for (let startIdx = 0; startIdx < totalPages; startIdx += PAGES_PER_CHUNK) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    if (!navigator.onLine) {
      throw new Error('প্রক্রিয়াকরণের সময় ইন্টারনেট সংযোগ বিচ্ছিন্ন হয়েছে।');
    }

    const endIdx = Math.min(startIdx + PAGES_PER_CHUNK - 1, totalPages - 1);
    const startPage = startIdx + 1;
    const endPage = endIdx + 1;

    onProgress({
      processedPages: startIdx,
      totalPages,
      currentRangeLabel: startPage === endPage ? `${startPage}` : `${startPage}–${endPage}`,
      extractedCount: allVoters.length,
    });

    const chunkDoc = await PDFDocument.create();
    const pageIndices: number[] = [];
    for (let p = startIdx; p <= endIdx; p++) {
      pageIndices.push(p);
    }
    const copiedPages = await chunkDoc.copyPages(srcDoc, pageIndices);
    copiedPages.forEach((p) => chunkDoc.addPage(p));

    const chunkBytes = await chunkDoc.save();
    const pdfBase64 = await bytesToBase64(chunkBytes);

    const chunkVoters = await sendChunkToServer(pdfBase64, startPage, endPage, signal);
    allVoters.push(...chunkVoters);

    // Rate limit pause (free tier friendly)
    if (endIdx < totalPages - 1) {
      await new Promise((resolve) => setTimeout(resolve, 4500));
    }

    onProgress({
      processedPages: endPage,
      totalPages,
      currentRangeLabel: startPage === endPage ? `${startPage}` : `${startPage}–${endPage}`,
      extractedCount: allVoters.length,
    });
  }

  return allVoters;
}
