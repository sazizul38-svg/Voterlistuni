export interface VoterRecord {
  page: number | string;
  name: string;
  voterNo: string;
  father: string;
  mother: string;
  occupation: string;
  dob: string;
  address: string;
  rawText?: string;
  serial?: string;
  area?: string;
  gender?: string;
}

export interface NormalizedVoter extends VoterRecord {
  id: string;
  serialNumber: string;
  pageLabel: string;
  isMigrated: boolean;
  statusNote: string;
  searchableWord: string;
  searchableNumber: string;
  searchableAll: string;
}

export type SearchFilterMode = 'all' | 'word' | 'number';
