import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { map, type Observable } from 'rxjs';
import { ApiResult, type ApiSuccess } from '@common/types/api.types';
import { snakeKeys } from '@common/utils/case.util';

@Injectable()
export class ResponseInterceptor implements NestInterceptor<unknown, ApiSuccess<unknown>> {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<ApiSuccess<unknown>> {
    return next.handle().pipe(
      map((result: unknown): ApiSuccess<unknown> => {
        if (result instanceof ApiResult) {
          return { success: true, data: snakeKeys(result.data), message: result.message };
        }
        return { success: true, data: snakeKeys(result ?? null) };
      }),
    );
  }
}
