const DELIMITERS = [',', ';', '\t'] as const;
const QUOTE = '"';
/** Every ZIP file, so every .xlsx, starts with these two letters. */
const ZIP_START = 'PK';

/** The delimiter used most in the header line; a comma when none is. */
const delimiterOf = (line: string): string =>
  DELIMITERS.reduce(
    (best, delimiter) =>
      line.split(delimiter).length > line.split(best).length ? delimiter : best,
    ',',
  );

/**
 * Rows of a CSV text. Handles quoted cells (with "" for a quote and line breaks inside), CRLF,
 * a byte order mark, and comma, semicolon or tab as the delimiter. Empty lines are dropped.
 */
export const parseCsv = (input: string): string[][] => {
  const text = input.replace(/^\uFEFF/, '');
  const delimiter = delimiterOf(text.split(/\r?\n/, 1)[0] ?? '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let isQuoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text.charAt(index);
    const next = text.charAt(index + 1);
    if (isQuoted) {
      isQuoted = char !== QUOTE || next === QUOTE;
      cell += char === QUOTE ? (isQuoted ? QUOTE : '') : char;
      index += char === QUOTE && next === QUOTE ? 1 : 0;
    } else if (char === QUOTE && cell === '') {
      isQuoted = true;
    } else if (char === delimiter) {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      index += char === '\r' && next === '\n' ? 1 : 0;
      rows.push([...row, cell]);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  rows.push([...row, cell]);
  return rows.filter((cells) => cells.some((value) => value.trim() !== ''));
};

/** A ZIP (an Excel .xlsx) or a file with NUL bytes (UTF-16, binary) is not a CSV text. */
export const isBinary = (buffer: Buffer): boolean =>
  buffer.subarray(0, ZIP_START.length).toString('latin1') === ZIP_START || buffer.includes(0);
