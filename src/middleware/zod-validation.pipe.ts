import { Injectable, type PipeTransform } from '@nestjs/common';
import { z } from 'zod';

/** Throws ZodError, which the global filter turns into VALIDATION_FAILED. */
@Injectable()
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform<unknown, z.infer<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    return this.schema.parse(value);
  }
}

/** Checks an :id route parameter. */
export const uuidPipe = new ZodValidationPipe(z.uuid());
