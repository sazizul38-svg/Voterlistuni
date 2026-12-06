import type { NormalizedVoter, SearchFilterMode, VoterRecord } from '../types/voter';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const EN_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function toEnglishDigits(input: string | number): string {
  const str = String(input ?? '');
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const code = ch.charCodeAt(0);
    if (code >= 0x09e6 && code <= 0x09ef) {
      out += EN_DIGITS[code - 0x09e6];
    } else {
      out += ch;
    }
  }
  return out;
}

export function toBengaliDigits(input: string | number): string {
  const str = String(input ?? '');
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const code = ch.charCodeAt(0);
    if (code >= 48 && code <= 57) {
      out += BN_DIGITS[code - 48];
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Normalizes a string character-by-character so indices match its NFC form 1:1.
 */
export function normalizeForMatch(input: string): string {
  const nfc = (input ?? '').normalize('NFC');
  let out = '';
  for (let i = 0; i < nfc.length; i++) {
    const ch = nfc[i];
    const code = ch.charCodeAt(0);
    if (code >= 0x09e6 && code <= 0x09ef) {
      out += EN_DIGITS[code - 0x09e6];
    } else if (code >= 65 && code <= 90) {
      out += ch.toLowerCase();
    } else {
      out += ch;
    }
  }
  return out;
}

export function extractSerial(record: VoterRecord, index: number): string {
  if (record.serial && record.serial.trim()) {
    return toBengaliDigits(record.serial.trim());
  }
  const raw = record.rawText?.trim() ?? '';
  const match = raw.match(/^([০-৯0-9]+)\s*[.\-:\)]/);
  if (match && match[1]) {
    return toBengaliDigits(match[1]);
  }
  const padded = String(index + 1).padStart(3, '0');
  return toBengaliDigits(padded);
}

export function normalizeVoterList(records: VoterRecord[]): NormalizedVoter[] {
  return records.map((record, index) => {
    const serialNumber = extractSerial(record, index);
    const pageLabel = toBengaliDigits(record.page ?? '');
    const raw = (record.rawText ?? '').trim();

    const isMigrated =
      !record.name?.trim() &&
      !record.voterNo?.trim() &&
      raw.length > 0;

    let statusNote = '';
    if (isMigrated) {
      const cleaned = raw.replace(/^[০-৯0-9]+\s*[.\-:\)]\s*/, '').trim();
      statusNote = cleaned || 'তথ্য স্থানান্তরিত / মাইগ্রেট হয়েছে';
    }

    const wordFields = [
      record.name,
      record.father,
      record.mother,
      record.occupation,
      record.address,
      record.area,
      record.gender,
      statusNote,
    ]
      .filter(Boolean)
      .join(' ');

    const numberFields = [
      serialNumber,
      record.voterNo,
      record.dob,
      pageLabel,
      record.area,
    ]
      .filter(Boolean)
      .join(' ');

    const allFields = [wordFields, numberFields, raw].filter(Boolean).join(' ');

    return {
      ...record,
      name: record.name?.trim() ?? '',
      voterNo: record.voterNo?.trim() ?? '',
      father: record.father?.trim() ?? '',
      mother: record.mother?.trim() ?? '',
      occupation: record.occupation?.trim() ?? '',
      dob: record.dob?.trim() ?? '',
      address: record.address?.trim() ?? '',
      area: record.area?.trim() ?? '',
      gender: record.gender?.trim() ?? '',
      id: `${index}-${serialNumber}-${record.voterNo || 'entry'}`,
      serialNumber,
      pageLabel,
      isMigrated,
      statusNote,
      searchableWord: normalizeForMatch(wordFields),
      searchableNumber: normalizeForMatch(numberFields),
      searchableAll: normalizeForMatch(allFields),
    };
  });
}

export function getSearchTokens(query: string): string[] {
  const normalized = normalizeForMatch(query).trim();
  if (!normalized) return [];
  return normalized.split(/\s+/).filter(Boolean);
}

export function filterVoters(
  voters: NormalizedVoter[],
  query: string,
  mode: SearchFilterMode
): NormalizedVoter[] {
  const tokens = getSearchTokens(query);
  if (tokens.length === 0) return voters;

  return voters.filter((voter) => {
    const haystack =
      mode === 'word'
        ? voter.searchableWord
        : mode === 'number'
          ? voter.searchableNumber
          : voter.searchableAll;

    return tokens.every((token) => haystack.includes(token));
  });
}

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

export function getHighlightSegments(text: string, query: string): HighlightSegment[] {
  if (!text) return [];
  const tokens = getSearchTokens(query);
  if (tokens.length === 0) {
    return [{ text, highlighted: false }];
  }

  const nfcText = text.normalize('NFC');
  const normText = normalizeForMatch(nfcText);

  const ranges: Array<[number, number]> = [];
  for (const token of tokens) {
    if (!token) continue;
    let startIdx = 0;
    while (startIdx < normText.length) {
      const foundIdx = normText.indexOf(token, startIdx);
      if (foundIdx === -1) break;
      ranges.push([foundIdx, foundIdx + token.length]);
      startIdx = foundIdx + token.length;
    }
  }

  if (ranges.length === 0) {
    return [{ text: nfcText, highlighted: false }];
  }

  ranges.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const [start, end] of ranges) {
    if (merged.length === 0 || start > merged[merged.length - 1][1]) {
      merged.push([start, end]);
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], end);
    }
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) {
      segments.push({ text: nfcText.slice(cursor, start), highlighted: false });
    }
    segments.push({ text: nfcText.slice(start, end), highlighted: true });
    cursor = end;
  }
  if (cursor < nfcText.length) {
    segments.push({ text: nfcText.slice(cursor), highlighted: false });
  }

  return segments;
}

export function formatVoterForCopy(voter: NormalizedVoter): string {
  const areaLine = voter.area ? `এলাকা: ${voter.area}` : '';
  const genderLine = voter.gender ? `ধরন: ${voter.gender}` : '';

  if (voter.isMigrated) {
    return [
      `ক্রমিক নং: ${voter.serialNumber}`,
      `অবস্থা: ${voter.statusNote}`,
      areaLine,
      genderLine,
      `পৃষ্ঠা নং: ${voter.pageLabel}`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `ক্রমিক নং: ${voter.serialNumber}`,
    `নাম: ${voter.name || 'উল্লেখ নেই'}`,
    `ভোটার নং: ${voter.voterNo || 'উল্লেখ নেই'}`,
    `পিতার নাম: ${voter.father || 'উল্লেখ নেই'}`,
    `মাতার নাম: ${voter.mother || 'উল্লেখ নেই'}`,
    `পেশা: ${voter.occupation || 'উল্লেখ নেই'}`,
    `জন্ম তারিখ: ${voter.dob || 'উল্লেখ নেই'}`,
    `ঠিকানা: ${voter.address || 'উল্লেখ নেই'}`,
    areaLine,
    genderLine,
    `পৃষ্ঠা নং: ${voter.pageLabel || 'উল্লেখ নেই'}`,
  ]
    .filter(Boolean)
    .join('\n');
}
