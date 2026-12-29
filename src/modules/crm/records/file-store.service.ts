import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { LIMITS } from '@common/constants';
import { decryptBytes, encryptBytes } from '@common/utils/encryption.util';
import { UPLOADS_CONFIG } from '@config/app.config';
import { FILE_FIELD, FILE_SIGNATURES } from './records.constants';
import type { ReceivedFile } from './records.types';

/** Encrypted files in a local folder for now; private object storage can replace it here only. */
@Injectable()
export class FileStoreService {
  async save(content: Buffer): Promise<string> {
    const key = randomUUID();
    const encrypted = encryptBytes(content);
    await mkdir(UPLOADS_CONFIG.privateDirectory, { recursive: true });
    await writeFile(join(UPLOADS_CONFIG.privateDirectory, key), encrypted);
    return key;
  }

  async read(key: string): Promise<Buffer> {
    return decryptBytes(await readFile(join(UPLOADS_CONFIG.privateDirectory, key)));
  }

  /** A file that is already gone is fine. */
  async remove(keys: string[]): Promise<void> {
    for (const key of keys) {
      await rm(join(UPLOADS_CONFIG.privateDirectory, key), { force: true });
    }
  }

  /** Undefined when there is no file in the right field, it is too big or of another type. */
  async receive(request: FastifyRequest): Promise<ReceivedFile | undefined> {
    try {
      const file = await request.file({ limits: { fileSize: LIMITS.ATTACHMENT_MAX_BYTES } });
      if (file?.fieldname !== FILE_FIELD) {
        return undefined;
      }
      const buffer = await file.toBuffer();
      const mimeType = this.typeOf(buffer);
      if (file.file.truncated || !mimeType) {
        return undefined;
      }
      return {
        buffer,
        mimeType,
        fileName: file.filename.slice(-LIMITS.FILE_NAME_MAX) || FILE_FIELD,
      };
    } catch {
      return undefined;
    }
  }

  private typeOf(buffer: Buffer): string | undefined {
    return FILE_SIGNATURES.find(({ parts }) =>
      parts.every(({ offset, bytes }) =>
        buffer.subarray(offset, offset + bytes.length).equals(bytes),
      ),
    )?.mimeType;
  }
}
