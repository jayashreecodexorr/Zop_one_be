import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import { ERROR_CODE } from '@common/constants';
import type { RequestUser, TenantStore } from '@common/types/request-user.types';
import { AppException } from '@common/utils/app.exception';

/** Holds the current user, dealership and IP address for one request. */
@Injectable()
export class TenantContext {
  private readonly storage = new AsyncLocalStorage<TenantStore>();

  run(ip: string, callback: () => void): void {
    this.storage.run({ ip }, callback);
  }

  setUser(user: RequestUser): void {
    const store = this.storage.getStore();
    if (!store) {
      throw new AppException(ERROR_CODE.INTERNAL_ERROR);
    }
    store.user = user;
  }

  get user(): RequestUser {
    const user = this.storage.getStore()?.user;
    if (!user) {
      throw new AppException(ERROR_CODE.AUTH_INVALID);
    }
    return user;
  }

  /** The user of the request, or undefined on a public route. */
  get optionalUser(): RequestUser | undefined {
    return this.storage.getStore()?.user;
  }

  get ip(): string | undefined {
    return this.storage.getStore()?.ip;
  }

  get dealerId(): string {
    const { dealerId } = this.user;
    if (dealerId === null) {
      throw new AppException(ERROR_CODE.FORBIDDEN);
    }
    return dealerId;
  }
}
