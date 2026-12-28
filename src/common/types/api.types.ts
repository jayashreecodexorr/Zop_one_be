import type { ApiBody } from '@nestjs/swagger';
import type { z } from 'zod';
import type { ERROR_CODES } from '@common/constants';

export type ErrorCode = keyof typeof ERROR_CODES;

export interface ResolvedError {
  code: ErrorCode;
  details?: unknown;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiError {
  success: false;
  error: { code: ErrorCode; message: string; details?: unknown };
}

/** Controllers return this when the response needs a message. */
export class ApiResult<T> {
  constructor(
    readonly data: T,
    readonly message: string,
  ) {}
}

export type SwaggerSchema = Extract<Parameters<typeof ApiBody>[0], { schema: unknown }>['schema'];

export interface ApiDocsOptions {
  summary: string;
  body?: z.ZodType;
  query?: z.ZodObject;
}
