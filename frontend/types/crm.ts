export const CRM_FIELDS = [
  "created_at",
  "name",
  "email",
  "country_code",
  "mobile_without_country_code",
  "company",
  "city",
  "state",
  "country",
  "lead_owner",
  "crm_status",
  "crm_note",
  "data_source",
  "possession_time",
  "description",
] as const;

export type CrmField = (typeof CRM_FIELDS)[number];

export type CrmRecord = Record<CrmField, string | null>;

export type RawCsvRow = Record<string, string>;

export interface SkippedRecord {
  reason: string;
  originalRow: RawCsvRow;
}

export interface ImportResult {
  headers: string[];
  totalRows: number;
  totalImported: number;
  totalSkipped: number;
  imported: CrmRecord[];
  skipped: SkippedRecord[];
  warnings: string[];
}

export interface PreviewResult {
  headers: string[];
  rowCount: number;
  sample: RawCsvRow[];
}
