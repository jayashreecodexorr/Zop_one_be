import { HttpException } from '@nestjs/common';
import { ERROR_CODES } from '@common/constants';
import type { ErrorCode } from '@common/types/api.types';

export class AppException extends HttpException {
  constructor(
    readonly code: ErrorCode,
    readonly details?: unknown,
  ) {
    super(ERROR_CODES[code].message, ERROR_CODES[code].status);
  }
}
