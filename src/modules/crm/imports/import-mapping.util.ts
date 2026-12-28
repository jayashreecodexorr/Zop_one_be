import { FIELD_ALIASES, IMPORT_FIELDS, IMPORT_LIMITS, SKIP_FIELD } from './imports.constants';
import type {
  ColumnMapping,
  ImportColumn,
  ImportCounts,
  ImportRecord,
  ImportRowCheck,
  ImportType,
} from './imports.types';

const EMPTY_HEADING = 'Column';

export const fieldsOf = (type: ImportType): readonly string[] => IMPORT_FIELDS[type];

/** "E-mail Address" → "emailaddress", to compare headings with the aliases. */
const headingKey = (heading: string): string => heading.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Headings made unique ("Phone", "Phone (2)"), so a mapping can name each column. */
export const uniqueHeaders = (headers: string[]): string[] => {
  const seen = new Map<string, number>();
  return headers.map((heading) => {
    const name = heading.trim() || EMPTY_HEADING;
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    return count > 1 ? `${name} (${count})` : name;
  });
};

const sampleOf = (rows: string[][], index: number): string =>
  rows.map((cells) => cells[index]?.trim() ?? '').find(Boolean) ?? '';

/** Each column with a sample and the field its heading suggests; a field is guessed once at most. */
export const guessColumns = (
  type: ImportType,
  headers: string[],
  rows: string[][],
): ImportColumn[] => {
  const used = new Set<string>();
  return headers.map((source, index) => {
    const key = headingKey(source);
    const field =
      fieldsOf(type).find((name) => !used.has(name) && FIELD_ALIASES[name]?.includes(key)) ??
      SKIP_FIELD;
    used.add(field);
    return { source, sample: sampleOf(rows, index), field };
  });
};

export const columnsOf = (headers: string[], rows: string[][], mapping: ColumnMapping[]) =>
  mapping.map(({ source, field }) => ({
    source,
    field,
    sample: sampleOf(rows, headers.indexOf(source)),
  }));

/** Every column is in the file once, every field belongs to the type, and no field is used twice. */
export const isMappingValid = (
  type: ImportType,
  headers: string[],
  mapping: ColumnMapping[],
): boolean => {
  const fields = mapping.map(({ field }) => field).filter((field) => field !== SKIP_FIELD);
  const sources = new Set(mapping.map(({ source }) => source));
  return (
    sources.size === mapping.length &&
    new Set(fields).size === fields.length &&
    mapping.every(
      ({ source, field }) =>
        headers.includes(source) && (field === SKIP_FIELD || fieldsOf(type).includes(field)),
    )
  );
};

/** The rows as field → cell text; columns mapped to skip are left out. */
export const toRecords = (
  headers: string[],
  rows: string[][],
  mapping: ColumnMapping[],
): ImportRecord[] => {
  const columns = mapping
    .filter(({ field }) => field !== SKIP_FIELD)
    .map(({ source, field }) => ({ field, index: headers.indexOf(source) }));
  return rows.map((cells, index) => ({
    row: index + IMPORT_LIMITS.FIRST_ROW,
    values: Object.fromEntries(
      columns.map(({ field, index: at }) => [field, cells[at]?.trim() ?? '']),
    ),
  }));
};

export const countOf = (checks: ImportRowCheck[]): ImportCounts => {
  const counts: ImportCounts = { new: 0, update: 0, skip: 0, error: 0 };
  checks.forEach(({ result }) => {
    counts[result] += 1;
  });
  return counts;
};
