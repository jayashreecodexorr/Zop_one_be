import { HttpException, Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { ERROR_CODE, HTTP_STATUS, LIMITS, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { isRecord } from './partner-payload.util';
import { PartnerLogRepository } from './partner-log.repository';
import { PartnerRepository } from './partner.repository';
import type { PartnerCall, PartnerOutcome } from './partner.types';

/** The data of a saved answer { success, data }. */
const dataOf = (saved: string): unknown => {
  const parsed: unknown = JSON.parse(saved);
  return isRecord(parsed) ? parsed.data : undefined;
};

const DUPLICATE_RESULT = 'Same Idempotency-Key: earlier answer sent again';

/** Keeps the raw copy first, runs the work, then writes the outcome to the call log. */
@Injectable()
export class PartnerLogService {
  constructor(
    private readonly logRepository: PartnerLogRepository,
    private readonly partnerRepository: PartnerRepository,
  ) {}

  async track<T>(
    call: PartnerCall,
    answer: z.ZodType<T>,
    work: () => Promise<PartnerOutcome<T>>,
  ): Promise<T> {
    const started = Date.now();
    const body = JSON.stringify(call.body ?? null);
    const isTooLarge = Buffer.byteLength(body) > LIMITS.PARTNER_BODY_MAX_BYTES;
    const logId = await this.logRepository.start(call, isTooLarge ? null : body);
    const end = (statusCode: number, outcome: Omit<PartnerOutcome<T>, 'data'>, data?: T) =>
      this.logRepository.finish(logId, {
        ...outcome,
        statusCode,
        responseBody: data === undefined ? null : JSON.stringify({ success: true, data }),
        durationMs: Date.now() - started,
      });
    try {
      if (isTooLarge) {
        throw new AppException(ERROR_CODE.PAYLOAD_TOO_LARGE);
      }
      const earlier = await this.earlierAnswer(call, answer);
      const outcome = earlier ?? (await work());
      await end(HTTP_STATUS.OK, outcome, outcome.data);
      await this.partnerRepository.markUsed(call.key.id);
      return outcome.data;
    } catch (error) {
      const status = error instanceof HttpException ? error.getStatus() : HTTP_STATUS.INTERNAL;
      const result =
        error instanceof AppException ? this.reason(error) : MESSAGES.ERROR.INTERNAL_ERROR;
      await end(status, { result, isDuplicate: false });
      throw error;
    }
  }

  /** A retry with the same Idempotency-Key gets the earlier answer and changes nothing. */
  private async earlierAnswer<T>(
    { key, idempotencyKey }: PartnerCall,
    answer: z.ZodType<T>,
  ): Promise<PartnerOutcome<T> | null> {
    const saved = idempotencyKey
      ? await this.logRepository.findAnswer(key.id, idempotencyKey)
      : null;
    const parsed = saved ? answer.safeParse(dataOf(saved)) : null;
    return parsed?.success
      ? { data: parsed.data, result: DUPLICATE_RESULT, isDuplicate: true }
      : null;
  }

  /** The calls of a dealership that is deleted. */
  removeAll(dealerId: string): Promise<void> {
    return this.logRepository.removeAll(dealerId);
  }

  private reason({ message, details }: AppException): string {
    return typeof details === 'string' ? `${message}: ${details}` : message;
  }
}
