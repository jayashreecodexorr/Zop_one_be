import {
  Catch,
  HttpException,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { FastifyReply } from 'fastify';
import { ZodError } from 'zod';
import { ERROR_CODE, ERROR_CODES, HTTP_STATUS, PRISMA_ERROR_CODES } from '@common/constants';
import type { ApiError, ErrorCode, ResolvedError } from '@common/types/api.types';
import { AppException } from '@common/utils/app.exception';
import { snakeKeys, toSnake } from '@common/utils/case.util';

const STATUS_TO_CODE: Readonly<Record<number, ErrorCode>> = {
  [HTTP_STATUS.UNAUTHORIZED]: ERROR_CODE.AUTH_INVALID,
  [HTTP_STATUS.FORBIDDEN]: ERROR_CODE.FORBIDDEN,
  [HTTP_STATUS.NOT_FOUND]: ERROR_CODE.NOT_FOUND,
  [HTTP_STATUS.CONFLICT]: ERROR_CODE.ALREADY_EXISTS,
  [HTTP_STATUS.PAYLOAD_TOO_LARGE]: ERROR_CODE.PAYLOAD_TOO_LARGE,
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const { code, details } = this.resolve(exception);
    const { status, message } = ERROR_CODES[code];
    if (status === HTTP_STATUS.INTERNAL) {
      this.logger.error(exception instanceof Error ? exception.stack : exception);
    }
    const body: ApiError = {
      success: false,
      error: { code, message, ...(details !== undefined && { details }) },
    };
    void host.switchToHttp().getResponse<FastifyReply>().status(status).send(body);
  }

  private resolve(exception: unknown): ResolvedError {
    if (exception instanceof AppException) {
      return { code: exception.code, details: snakeKeys(exception.details) };
    }
    if (exception instanceof ZodError) {
      return { code: ERROR_CODE.VALIDATION_FAILED, details: this.fieldErrors(exception) };
    }
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return { code: PRISMA_ERROR_CODES[exception.code] ?? ERROR_CODE.INTERNAL_ERROR };
    }
    return { code: this.codeFromStatus(this.statusOf(exception)) };
  }

  private fieldErrors(error: ZodError): Record<string, string[]> {
    const fields: Record<string, string[]> = {};
    for (const issue of error.issues) {
      (fields[issue.path.map((part) => toSnake(String(part))).join('.') || 'request'] ??= []).push(
        issue.message,
      );
    }
    return fields;
  }

  /** Nest errors use getStatus(); Fastify errors (for example broken JSON) use statusCode. */
  private statusOf(exception: unknown): number {
    if (exception instanceof HttpException) {
      return exception.getStatus();
    }
    if (exception instanceof Error && 'statusCode' in exception) {
      return Number(exception.statusCode);
    }
    return HTTP_STATUS.INTERNAL;
  }

  private codeFromStatus(status: number): ErrorCode {
    const isClientError = status >= HTTP_STATUS.BAD_REQUEST && status < HTTP_STATUS.INTERNAL;
    const fallback = isClientError ? ERROR_CODE.VALIDATION_FAILED : ERROR_CODE.INTERNAL_ERROR;
    return STATUS_TO_CODE[status] ?? fallback;
  }
}
