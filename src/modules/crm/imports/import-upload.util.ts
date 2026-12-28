import type { FastifyRequest } from 'fastify';
import { IMPORT_LIMITS, UPLOAD_FIELDS } from './imports.constants';
import type { ImportUpload } from './imports.types';

/** The type field (sent before the file) and the file; undefined when the file is missing or too big. */
export const readUpload = async (request: FastifyRequest): Promise<ImportUpload | undefined> => {
  try {
    const file = await request.file({ limits: { fileSize: IMPORT_LIMITS.FILE_MAX_BYTES } });
    if (file?.fieldname !== UPLOAD_FIELDS.FILE) {
      return undefined;
    }
    const buffer = await file.toBuffer();
    const field = file.fields[UPLOAD_FIELDS.TYPE];
    const type =
      field && !Array.isArray(field) && field.type === 'field' ? String(field.value) : '';
    return file.file.truncated ? undefined : { type, fileName: file.filename, buffer };
  } catch {
    return undefined;
  }
};
