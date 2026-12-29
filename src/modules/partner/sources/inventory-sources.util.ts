import { toSnake } from '@common/utils/case.util';
import { isRecord, leavesOf } from '../partner-payload.util';
import type { SourceMapping } from '../partner.types';
import { MAPPING_FIELDS, SOURCE_LIMITS } from './inventory-sources.constants';
import type { SourceField, StatusCount, StatusCounts } from './inventory-sources.types';
import { readerOf } from '../vehicle-reader.util';

export const countsOf = (counts: StatusCount[], sourceId: string): StatusCounts => {
  const result: StatusCounts = { pending: 0, saved: 0, failed: 0 };
  counts
    .filter((count) => count.sourceId === sourceId)
    .forEach(({ status, count }) => {
      result[status] = count;
    });
  return result;
};

/** The field names of the payloads, each once, with the first example and the column it fills. */
export const sourceFields = (payloads: unknown[], mapping: SourceMapping): SourceField[] => {
  const fields = new Map<string, SourceField>();
  for (const payload of payloads.filter(isRecord)) {
    const { pick, used } = readerOf(payload, mapping);
    MAPPING_FIELDS.forEach(pick);
    // A list of objects, such as photos, is one field
    const lists = Object.entries(payload).filter(([, value]) => Array.isArray(value));
    const leaves = leavesOf(payload).map(({ key, value }) => ({
      path: lists.find(([name]) => key.startsWith(`${name}.`))?.[0] ?? key,
      value,
    }));
    // { make: { id, name } } fills make as a whole
    const columnOf = (path: string) =>
      [...used].find(([at]) => path === at || path.startsWith(`${at}.`))?.[1];
    for (const { path, value } of leaves) {
      const known = fields.get(path);
      const column = columnOf(path);
      fields.set(path, {
        path,
        sample: known?.sample || value.slice(0, SOURCE_LIMITS.SAMPLE_MAX),
        field: known?.field ?? (column ? toSnake(column) : null),
      });
    }
  }
  return [...fields.values()].slice(0, SOURCE_LIMITS.FIELDS_MAX);
};
