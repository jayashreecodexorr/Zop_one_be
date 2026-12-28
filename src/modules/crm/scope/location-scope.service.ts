import { Injectable } from '@nestjs/common';
import { LocationStatus } from '@prisma/client';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { PrismaService } from '@database/prisma.service';
import { TenantContext } from '@middleware/tenant-context';

/** Which locations of the dealership the user of the request may work with. */
@Injectable()
export class LocationScopeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: TenantContext,
  ) {}

  /** Active locations of the user: all of them in a view or with all_locations, else the assigned ones. */
  async allowedIds(): Promise<string[]> {
    const { userId, type } = this.context.user;
    const dealerId = this.context.dealerId;
    const membership =
      type === 'view'
        ? null
        : await this.prisma.membership.findUnique({
            where: { userId_dealerId: { userId, dealerId } },
            select: { id: true, allLocations: true },
          });
    const assigned =
      membership && !membership.allLocations
        ? { memberships: { some: { membershipId: membership.id } } }
        : {};
    const locations = await this.prisma.location.findMany({
      where: { dealerId, status: LocationStatus.ACTIVE, ...assigned },
      select: { id: true },
    });
    return locations.map(({ id }) => id);
  }

  /** The asked location when the user may use it, else all the user's locations. */
  async resolve(locationId?: string): Promise<string[]> {
    const allowed = await this.allowedIds();
    if (!locationId) {
      return allowed;
    }
    if (!allowed.includes(locationId)) {
      throw new AppException(ERROR_CODE.FORBIDDEN, MESSAGES.DETAIL.LOCATION_NOT_ALLOWED);
    }
    return [locationId];
  }
}
