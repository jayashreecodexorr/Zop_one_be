import { Injectable } from '@nestjs/common';
import { BaseRepository } from '@database/base.repository';
import { PrismaService } from '@database/prisma.service';
import { TenantContext } from '@middleware/tenant-context';
import { OPEN_LEAD_STATUSES } from '../customers/customers.constants';
import { IMPORT_LIMITS } from './imports.constants';
import {
  KNOWN_CUSTOMER_SELECT,
  VEHICLE_REF_SELECT,
  type CustomerWrites,
  type KnownCustomer,
  type LeadWrites,
  type VehicleRef,
  type VehicleWrites,
} from './imports.types';

/** Rows in groups of SAVE_CHUNK, one insert each. */
const chunks = <T>(rows: T[]): T[][] =>
  Array.from({ length: Math.ceil(rows.length / IMPORT_LIMITS.SAVE_CHUNK) }, (_, index) =>
    rows.slice(index * IMPORT_LIMITS.SAVE_CHUNK, (index + 1) * IMPORT_LIMITS.SAVE_CHUNK),
  );

/**
 * Reads use this.db (dealer_id added). Saves are batch inserts in one transaction on PrismaService,
 * because lead vehicles, notes and logs are not tenant tables; every row there names dealer_id itself.
 */
@Injectable()
export class ImportsRepository extends BaseRepository {
  constructor(
    private readonly prisma: PrismaService,
    context: TenantContext,
  ) {
    super(prisma, context);
  }

  /** Oldest first, so the oldest customer wins a match. */
  findCustomers(phoneKeys: string[], emails: string[]): Promise<KnownCustomer[]> {
    if (!phoneKeys.length && !emails.length) {
      return Promise.resolve([]);
    }
    return this.db.customer.findMany({
      where: { OR: [{ phoneKey: { in: phoneKeys } }, { email: { in: emails } }] },
      select: KNOWN_CUSTOMER_SELECT,
      orderBy: { createdAt: 'asc' },
    });
  }

  /** The newest open lead of each customer, by customer id. */
  async openLeads(customerIds: string[]): Promise<Map<string, string>> {
    if (!customerIds.length) {
      return new Map();
    }
    const leads = await this.db.lead.findMany({
      where: { customerId: { in: customerIds }, statusCode: { in: [...OPEN_LEAD_STATUSES] } },
      select: { id: true, customerId: true },
      orderBy: { createdAt: 'asc' },
    });
    return new Map(leads.map(({ id, customerId }) => [customerId, id]));
  }

  findVehicles(stocks: string[], vins: string[]): Promise<VehicleRef[]> {
    if (!stocks.length && !vins.length) {
      return Promise.resolve([]);
    }
    return this.db.vehicle.findMany({
      where: { OR: [{ stockNumber: { in: stocks } }, { vin: { in: vins } }] },
      select: VEHICLE_REF_SELECT,
    });
  }

  async saveLeads(writes: LeadWrites): Promise<void> {
    const { customers, customerUpdates, leads, vehicles, notes, logs } = writes;
    const { prisma } = this;
    const { dealerId } = this.context;
    await prisma.$transaction([
      ...customerUpdates.map(({ id, data }) =>
        prisma.customer.update({ where: { id, dealerId }, data }),
      ),
      ...chunks(customers).map((data) => prisma.customer.createMany({ data })),
      ...chunks(leads).map((data) => prisma.lead.createMany({ data })),
      ...chunks(vehicles).map((data) => prisma.leadVehicle.createMany({ data })),
      ...chunks(notes).map((data) => prisma.leadNote.createMany({ data })),
      ...chunks(logs).map((data) => prisma.leadLog.createMany({ data })),
    ]);
  }

  async saveCustomers({ creates, updates }: CustomerWrites): Promise<void> {
    const { dealerId } = this.context;
    await this.prisma.$transaction([
      ...chunks(creates).map((data) => this.prisma.customer.createMany({ data })),
      ...updates.map(({ id, data }) =>
        this.prisma.customer.update({ where: { id, dealerId }, data }),
      ),
    ]);
  }

  async saveVehicles({ creates, updates }: VehicleWrites): Promise<void> {
    const { dealerId } = this.context;
    await this.prisma.$transaction([
      ...chunks(creates).map((data) =>
        this.prisma.vehicle.createMany({ data, skipDuplicates: true }),
      ),
      ...updates.map(({ id, data }) =>
        this.prisma.vehicle.update({ where: { id, dealerId }, data }),
      ),
    ]);
  }
}
