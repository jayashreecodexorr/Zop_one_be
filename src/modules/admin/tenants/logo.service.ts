import { randomUUID } from 'node:crypto';
import { rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { Injectable } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { UPLOADS_CONFIG } from '@config/app.config';
import { LOGO_FIELD, LOGO_SIGNATURES } from './tenants.constants';

/** Saves logos in a local folder for now; object storage can replace it without changing the API. */
@Injectable()
export class LogoService {
  async save(request: FastifyRequest): Promise<string> {
    const buffer = await this.readFile(request);
    const extension = buffer && this.extensionOf(buffer);
    if (!buffer || !extension) {
      throw new AppException(ERROR_CODE.VALIDATION_FAILED, MESSAGES.DETAIL.LOGO_INVALID);
    }
    const fileName = `${randomUUID()}.${extension}`;
    await writeFile(join(UPLOADS_CONFIG.directory, UPLOADS_CONFIG.logoFolder, fileName), buffer);
    return `${UPLOADS_CONFIG.logoBaseUrl}${fileName}`;
  }

  async remove(logoUrl: string | null): Promise<void> {
    if (logoUrl?.startsWith(UPLOADS_CONFIG.logoBaseUrl)) {
      // Only the file name, so an address with ../ cannot reach another folder
      const file = join(UPLOADS_CONFIG.directory, UPLOADS_CONFIG.logoFolder, basename(logoUrl));
      await rm(file, { force: true });
    }
  }

  /** Undefined when the request has no file in the right field, or the file is too big. */
  private async readFile(request: FastifyRequest): Promise<Buffer | undefined> {
    try {
      const file = await request.file();
      if (file?.fieldname !== LOGO_FIELD) {
        return undefined;
      }
      const buffer = await file.toBuffer();
      // toBuffer() normally throws past the size limit; a cut file is refused here as well
      return file.file.truncated ? undefined : buffer;
    } catch {
      return undefined;
    }
  }

  private extensionOf(buffer: Buffer): string | undefined {
    return LOGO_SIGNATURES.find(({ parts }) =>
      parts.every(({ offset, bytes }) =>
        buffer.subarray(offset, offset + bytes.length).equals(bytes),
      ),
    )?.extension;
  }
}
