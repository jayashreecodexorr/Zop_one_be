import type { LeadOptionKind } from '@prisma/client';
import { cleanName } from '@common/utils/text.util';
import { KNOWN_OPTIONS, OPTION_KINDS } from './lead-options.constants';
import type { KnownOption, NewOption, OptionItem, OptionRow } from './lead-options.types';

/** Only the letters and digits in lower case, so "Walk in", "walk-in" and "WALK  IN" are one entry. */
export const toOptionKey = (label: string): string =>
  label
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '');

/** "Trade show 2027" is saved on the lead as trade_show_2027. */
export const toOptionCode = (label: string): string =>
  label
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '_')
    .replace(/^_|_$/g, '');

/** The entry with this name or code, however it is typed. */
export const findOption = (options: readonly OptionRow[], text: string): OptionRow | undefined => {
  const key = toOptionKey(text);
  return key
    ? (options.find(({ nameKey }) => nameKey === key) ??
        options.find(({ code }) => toOptionKey(code) === key))
    : undefined;
};

export const toNewOption = (kind: LeadOptionKind, label: string): NewOption => ({
  kind,
  code: toOptionCode(label),
  label: cleanName(label),
  nameKey: toOptionKey(label),
});

/** Entries of this parent and the ones without a parent; all of them when no parent is given. */
export const optionsUnder = (options: OptionRow[], parentCode?: string | null): OptionRow[] =>
  options.filter((row) => !parentCode || !row.parentCode || row.parentCode === parentCode);

/** Two sources can have a campaign with the same name; the code of the second one names its source. */
export const childOption = (
  option: NewOption,
  options: readonly OptionRow[],
  parentCode?: string | null,
): NewOption => {
  const isTaken = options.some(({ code }) => code === option.code);
  return {
    ...option,
    parentCode: parentCode ?? '',
    code: isTaken && parentCode ? `${parentCode}_${option.code}` : option.code,
  };
};

const fromKnown = (kind: LeadOptionKind, known: KnownOption, index: number): NewOption => ({
  ...toNewOption(kind, known.label),
  code: known.code,
  isDefault: known.isDefault ?? false,
  position: index + 1,
});

/** The rows of the known entries with these codes; a code nobody knows is left out. */
export const knownOptions = (kind: LeadOptionKind, codes: readonly string[]): NewOption[] =>
  KNOWN_OPTIONS[kind]
    .map((known, index) => fromKnown(kind, known, index))
    .filter(({ code }) => codes.includes(code));

/** The entries every new dealership starts with. */
export const defaultOptions = (): NewOption[] =>
  OPTION_KINDS.flatMap((kind) =>
    KNOWN_OPTIONS[kind]
      .map((known, index) => fromKnown(kind, known, index))
      .filter(({ isDefault }) => isDefault),
  );

/** "follow_up" as "Follow up". */
export const readable = (code: string): string => {
  const words = code.replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Choices of a fixed list; a name that does not read like its code is given in labels. */
export const toOptions = (
  codes: readonly string[],
  labels: Readonly<Record<string, string>> = {},
): OptionItem[] => codes.map((code) => ({ code, label: labels[code] ?? readable(code) }));
