import { cleanName, toNameKey } from '@common/utils/text.util';

/** Nested Prisma write: links the city with this name, or adds it to the shared list first. */
export function cityInput(name: string) {
  const nameKey = toNameKey(name);
  return { connectOrCreate: { where: { nameKey }, create: { name: cleanName(name), nameKey } } };
}
