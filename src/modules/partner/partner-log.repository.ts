import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { HTTP_STATUS, LIMITS } from '@common/constants';
import { PARTNER_LOG_MODEL } from './partner.constants';
import type { PartnerCall, PartnerLog, PartnerLogEnd } from './partner.types';

const daysFrom = (date: Date, days: number): Date =>
  new Date(date.getTime() + days * LIMITS.DAY_MS);

/** The raw copy of every partner call, in MongoDB. It is deleted after PARTNER_LOG_DAYS. */
@Injectable()
export class PartnerLogRepository {
  constructor(@InjectModel(PARTNER_LOG_MODEL) private readonly logs: Model<PartnerLog>) {}

  /** Saved before any other work, so nothing that came in is lost. */
  async start({ key, method, path, headers, idempotencyKey }: PartnerCall, body: string | null) {
    const at = new Date();
    const { id } = await this.logs.create({
      dealerId: key.dealerId,
      keyId: key.id,
      keyPrefix: key.prefix,
      keyLastFour: key.lastFour,
      method,
      path,
      headers,
      requestBody: body,
      result: 'Received',
      idempotencyKey,
      at,
      expireAt: daysFrom(at, LIMITS.PARTNER_FAILED_LOG_DAYS),
    });
    return id;
  }

  /** Failed calls are kept longer, so they can still be looked into. */
  async finish(id: string, end: PartnerLogEnd): Promise<void> {
    const days =
      end.statusCode < HTTP_STATUS.BAD_REQUEST
        ? LIMITS.PARTNER_LOG_DAYS
        : LIMITS.PARTNER_FAILED_LOG_DAYS;
    await this.logs.updateOne({ _id: id }, { ...end, expireAt: daysFrom(new Date(), days) });
  }

  /** The answer of an earlier successful call with the same Idempotency-Key. */
  async findAnswer(keyId: string, idempotencyKey: string): Promise<string | null> {
    const earlier = await this.logs
      .findOne(
        { keyId, idempotencyKey, statusCode: { $lt: HTTP_STATUS.BAD_REQUEST } },
        { responseBody: 1 },
      )
      .sort({ at: -1 })
      .lean();
    return earlier?.responseBody ?? null;
  }

  async removeAll(dealerId: string): Promise<void> {
    await this.logs.deleteMany({ dealerId });
  }
}
