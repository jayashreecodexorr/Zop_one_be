import { isRecord, textOf } from './partner-payload.util';
import { FEATURES_MAX, PHOTO_URL_MAX, PHOTOS_MAX, URL_KEYS } from './vehicle-fields.constants';

const IMAGE_FILE = /\.(jpe?g|png|webp|gif|avif|bmp|heic)(\?.*)?$/i;

/** A list, a JSON list in a text (["a","b"]), or one text cut at the separator. */
const partsOf = (value: unknown, separator: RegExp): unknown[] => {
  if (Array.isArray(value)) {
    return value;
  }
  const text = textOf(value);
  if (text.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(text);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      // Not a JSON list after all: read as a text
    }
  }
  return text.split(separator);
};

/** Only http(s) links, so a script link never reaches a page. */
export const linkOf = (value: unknown): string | undefined => {
  const text = isRecord(value)
    ? textOf(URL_KEYS.map((key) => value[key]).find((url) => textOf(url) !== ''))
    : textOf(value);
  return /^https?:\/\//i.test(text) && text.length <= PHOTO_URL_MAX && URL.canParse(text)
    ? text
    : undefined;
};

/**
 * Photo links in order, each once. A text list can be cut off by the sender: when the other links end
 * as image files and the last does not, the last one is broken and left out.
 */
export const photosOf = (value: unknown): string[] | undefined => {
  const parts = partsOf(value, /[;|\s]+|,(?=\s*https?:)/);
  const links = [...new Set(parts.flatMap((part) => linkOf(part) ?? []))];
  const last = links.at(-1);
  const isCut =
    typeof value === 'string' &&
    links.length > 1 &&
    last !== undefined &&
    !IMAGE_FILE.test(last) &&
    links.slice(0, -1).every((link) => IMAGE_FILE.test(link));
  const photos = links.slice(0, isCut ? -1 : undefined).slice(0, PHOTOS_MAX);
  return photos.length ? photos : undefined;
};

export const featuresOf = (value: unknown): string[] | undefined => {
  const names = partsOf(value, /[,;|\n]+/).map(textOf);
  const features = [...new Set(names.filter(Boolean))].slice(0, FEATURES_MAX);
  return features.length ? features : undefined;
};
