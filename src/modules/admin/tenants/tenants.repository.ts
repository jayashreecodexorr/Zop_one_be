import { Injectable } from '@nestjs/common';
import { MembershipStatus, type Prisma, TenantStatus } from '@prisma/client';
import type { PageArgs } from '@common/types/pagination.types';
import { toPageQuery } from '@common/utils/pagination.util';
import { cleanName, toNameKey } from '@common/utils/text.util';
import { PrismaService } from '@database/prisma.service';
import { defaultSteps } from '@modules/crm/journey/journey.util';
import { defaultOptions } from '@modules/crm/lead-options/lead-options.util';
import { locationData } from '@modules/admin/locations/locations.util';
import { replaceInvites } from '@modules/invitations/invitations.util';
import type { NewInvite } from '@modules/invitations/invitations.types';
import {
  TENANT_SELECT,
  TENANT_STATE_SELECT,
  type OwnerChange,
  type TenantDto,
  type TenantFilters,
  type TenantRow,
  type TenantState,
  type TenantTarget,
} from './tenants.types';

const NOT_DELETED = { deletedAt: null };

/** Columns typed in the dealership form. */
const tenantColumns = ({ name, owner, logoUrl }: TenantDto) => ({
  name: cleanName(name),
  nameKey: toNameKey(name),
  ownerName: owner.name,
  email: owner.email,
  phone: owner.phone,
  logoUrl,
});

/** Nested write: the person of this email, added first when the email is new. */
const ownerUser = ({ owner }: TenantDto) => ({
  connectOrCreate: {
    where: { email: owner.email },
    create: { email: owner.email, name: owner.name, phone: owner.phone },
  },
});

/** The Master Panel works across dealerships, so this does not use BaseRepository. */
@Injectable()
export class TenantsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list({ search, status }: TenantFilters, page: PageArgs): Promise<[TenantRow[], number]> {
    const contains = { contains: search, mode: 'insensitive' } as const;
    const where: Prisma.TenantWhereInput = {
      ...NOT_DELETED,
      status,
      ...(search && {
        OR: [{ name: contains }, { ownerName: contains }, { email: contains }, { phone: contains }],
      }),
    };
    return Promise.all([
      this.prisma.tenant.findMany({
        where,
        select: TENANT_SELECT,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...toPageQuery(page),
      }),
      this.prisma.tenant.count({ where }),
    ]);
  }

  async countByStatus(): Promise<Map<TenantStatus, number>> {
    const rows = await this.prisma.tenant.groupBy({
      by: ['status'],
      where: NOT_DELETED,
      _count: true,
    });
    return new Map(rows.map(({ status, _count: count }) => [status, count]));
  }

  findItem(id: string): Promise<TenantRow | null> {
    return this.prisma.tenant.findFirst({
      where: { id, ...NOT_DELETED },
      select: TENANT_SELECT,
    });
  }

  findState(id: string): Promise<TenantState | null> {
    return this.prisma.tenant.findFirst({
      where: { id, ...NOT_DELETED },
      select: TENANT_STATE_SELECT,
    });
  }

  /** The id of the dealership that uses this name, if any. */
  async findIdByName(name: string): Promise<string | null> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { nameKey: toNameKey(name) },
      select: { id: true },
    });
    return tenant?.id ?? null;
  }

  /** True when the email is already a login: of a dealership not deleted, or of a super admin. */
  async isLoginUsed(email: string): Promise<boolean> {
    const count = await this.prisma.membership.count({
      where: { user: { email }, OR: [{ dealerId: null }, { tenant: NOT_DELETED }] },
    });
    return count > 0;
  }

  /** The dealership, its location, the owner's invited membership and the invite in one write. */
  create(dto: TenantDto, ownerRoleId: string, invite: NewInvite): Promise<TenantRow> {
    return this.prisma.tenant.create({
      data: {
        ...tenantColumns(dto),
        locations: { create: locationData(dto.location) },
        leadOptions: { create: defaultOptions() },
        journeySteps: { create: defaultSteps() },
        memberships: {
          create: {
            status: MembershipStatus.INVITED,
            allLocations: true,
            role: { connect: { id: ownerRoleId } },
            user: ownerUser(dto),
            invitations: { create: invite.data },
          },
        },
      },
      select: TENANT_SELECT,
    });
  }

  /** Without an invite: the dealership and its owner are active, and the owner gets this password. */
  async createActive(
    dto: TenantDto,
    ownerRoleId: string,
    passwordHash: string,
  ): Promise<TenantRow> {
    const [tenant] = await this.prisma.$transaction([
      this.prisma.tenant.create({
        data: {
          ...tenantColumns(dto),
          status: TenantStatus.ACTIVE,
          locations: { create: locationData(dto.location) },
          leadOptions: { create: defaultOptions() },
          journeySteps: { create: defaultSteps() },
          memberships: {
            create: {
              status: MembershipStatus.ACTIVE,
              allLocations: true,
              role: { connect: { id: ownerRoleId } },
              user: ownerUser(dto),
            },
          },
        },
        select: TENANT_SELECT,
      }),
      // Also for a person left over from a deleted dealership, whose old password is unknown here
      this.prisma.user.update({ where: { email: dto.owner.email }, data: { passwordHash } }),
    ]);
    return tenant;
  }

  /** Changes the location of locationId (added when missing). With ownerChange the invite moves to the new email. */
  update(
    { id, locationId }: TenantTarget,
    dto: TenantDto,
    ownerChange: OwnerChange | null,
  ): Promise<TenantRow> {
    const location = locationData(dto.location);
    return this.prisma.tenant.update({
      where: { id },
      data: {
        ...tenantColumns(dto),
        locations: locationId
          ? { update: { where: { id: locationId }, data: location } }
          : { create: location },
        ...(ownerChange && {
          memberships: {
            update: {
              where: { id: ownerChange.membershipId },
              data: { user: ownerUser(dto), invitations: replaceInvites(ownerChange.invite) },
            },
          },
        }),
      },
      select: TENANT_SELECT,
    });
  }

  setStatus(id: string, status: TenantStatus): Promise<TenantRow> {
    return this.prisma.tenant.update({
      where: { id },
      data: { status },
      select: TENANT_SELECT,
    });
  }

  async replaceInvite(membershipId: string, invite: NewInvite): Promise<void> {
    await this.prisma.membership.update({
      where: { id: membershipId },
      data: { invitations: replaceInvites(invite) },
    });
  }
}
