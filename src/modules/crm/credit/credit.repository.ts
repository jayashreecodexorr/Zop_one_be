import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PRISMA_ERROR_CODES, ERROR_CODE } from '@common/constants';
import type { TenantTx } from '@common/types/repository.types';
import { omitKeys } from '@common/utils/object.util';
import { BaseRepository } from '@database/base.repository';
import { assertSaved, logActivity } from '../records/records.util';
import type { LeadRef, Stamp } from '../records/records.types';
import { PRIMARY } from './credit.constants';
import {
  APPLICATION_INCLUDE,
  type ApplicantChange,
  type ApplicationRow,
  type CreditTarget,
  type UpdateCreditDto,
} from './credit.types';

const isDuplicate = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  PRISMA_ERROR_CODES[error.code] === ERROR_CODE.ALREADY_EXISTS;

@Injectable()
export class CreditRepository extends BaseRepository {
  find(leadId: string): Promise<ApplicationRow | null> {
    return this.db.creditApplication.findFirst({
      where: { leadId },
      include: APPLICATION_INCLUDE,
    });
  }

  /** Two people starting it at once get the same application: the second insert finds the first. */
  async start({ id, customerId, customer }: LeadRef, stamp: Stamp): Promise<void> {
    const { firstName, lastName } = customer;
    const applicant = { ...stamp, role: PRIMARY, customerId, firstName, lastName };
    try {
      await this.db.$transaction(async (tx) => {
        const { id: applicationId } = await tx.creditApplication.create({
          data: { ...stamp, leadId: id, applicants: { create: applicant } },
        });
        // Money received before the application counts for it too
        await tx.receipt.updateMany({
          where: { leadId: id, creditApplicationId: null },
          data: { creditApplicationId: applicationId },
        });
        await this.log(
          tx,
          { leadId: id, applicationId, stamp },
          'credit_started',
          'Credit application started',
        );
      });
    } catch (error) {
      if (!isDuplicate(error)) {
        throw error;
      }
    }
  }

  update(row: ApplicationRow, dto: UpdateCreditDto, target: CreditTarget): Promise<void> {
    const { rowVersion = row.rowVersion, ...data } = dto;
    const { updatedBy } = target.stamp;
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.creditApplication.updateMany({
        where: { id: row.id, rowVersion },
        data: { ...data, updatedBy, rowVersion: { increment: 1 } },
      });
      assertSaved(count);
      if (dto.status && dto.status !== row.status) {
        const label = dto.status.replaceAll('_', ' ');
        await this.log(tx, target, 'credit_decided', `Credit status: ${label}`, {
          status: [row.status, dto.status],
        });
      } else {
        // The changed fields are finance data, so the entry names none of them
        await this.log(tx, target, 'credit_changed', 'Credit application changed');
      }
    });
  }

  /** Without an id a new applicant is added; a list that was sent replaces the saved one. */
  saveApplicant(target: CreditTarget, change: ApplicantChange, id?: string): Promise<void> {
    const { stamp, applicationId } = target;
    return this.db.$transaction(async (tx) => {
      await this.touch(tx, target);
      const applicantId = id ?? (await this.addApplicant(tx, target, change));
      if (id) {
        await tx.applicant.updateMany({
          where: { id, creditApplicationId: applicationId },
          data: { ...change.data, updatedBy: stamp.updatedBy, rowVersion: { increment: 1 } },
        });
      }
      await this.saveLists(tx, applicantId, change, stamp);
      const consent = change.data.consentStatus;
      const summary =
        typeof consent === 'string'
          ? `Credit consent: ${consent.replaceAll('_', ' ')}`
          : `Applicant ${id ? 'changed' : 'added'}`;
      await this.log(tx, target, 'applicant_saved', summary);
    });
  }

  removeApplicant(target: CreditTarget, id: string): Promise<void> {
    return this.db.$transaction(async (tx) => {
      await this.touch(tx, target);
      await tx.applicant.deleteMany({ where: { id, creditApplicationId: target.applicationId } });
      await this.log(tx, target, 'applicant_removed', 'Applicant removed');
    });
  }

  async logReveal(target: CreditTarget, field: string): Promise<void> {
    const summary = `${field === 'sin' ? 'SIN' : 'Licence number'} viewed`;
    await this.db.$transaction((tx) => this.log(tx, target, 'sensitive_viewed', summary));
  }

  async isActiveLender(id: string): Promise<boolean> {
    return (await this.db.lender.count({ where: { id, isActive: true } })) > 0;
  }

  async hasCustomer(id: string): Promise<boolean> {
    return (await this.db.customer.count({ where: { id } })) > 0;
  }

  private async addApplicant(
    tx: TenantTx,
    { stamp, applicationId }: CreditTarget,
    { data }: ApplicantChange,
  ): Promise<string> {
    const fields = data as Omit<Prisma.ApplicantUncheckedCreateInput, 'dealerId'>;
    const { id } = await tx.applicant.create({
      data: { ...fields, ...stamp, creditApplicationId: applicationId },
    });
    return id;
  }

  /** Homes keep their rows apart from employer addresses, which belong to the jobs. */
  private async saveLists(
    tx: TenantTx,
    applicantId: string,
    { addresses, employment }: ApplicantChange,
    stamp: Stamp,
  ): Promise<void> {
    if (addresses) {
      await tx.applicantAddress.deleteMany({
        where: { applicantId, addressType: { not: 'employer' } },
      });
      await tx.applicantAddress.createMany({
        data: addresses.map(({ place, ...home }, position) => ({
          ...stamp,
          ...place,
          ...omitKeys(home, 'id'),
          applicantId,
          position,
        })),
      });
    }
    if (employment) {
      await this.saveJobs(tx, applicantId, employment, stamp);
    }
  }

  private async saveJobs(
    tx: TenantTx,
    applicantId: string,
    employment: NonNullable<ApplicantChange['employment']>,
    stamp: Stamp,
  ): Promise<void> {
    await tx.employment.deleteMany({ where: { applicantId } });
    await tx.applicantAddress.deleteMany({ where: { applicantId, addressType: 'employer' } });
    for (const [position, { employerAddress, ...job }] of employment.entries()) {
      const address = employerAddress && {
        ...stamp,
        ...employerAddress,
        applicantId,
        position,
        addressType: 'employer',
      };
      const saved = address && (await tx.applicantAddress.create({ data: address }));
      await tx.employment.create({
        data: {
          ...stamp,
          ...omitKeys(job, 'id'),
          applicantId,
          position,
          addressId: saved?.id ?? null,
        },
      });
    }
  }

  private async touch(tx: TenantTx, { applicationId, stamp }: CreditTarget): Promise<void> {
    await tx.creditApplication.updateMany({
      where: { id: applicationId },
      data: { updatedBy: stamp.updatedBy, rowVersion: { increment: 1 } },
    });
  }

  private log(
    tx: TenantTx,
    { leadId, applicationId, stamp }: CreditTarget,
    eventCode: string,
    summary: string,
    changes?: Prisma.InputJsonObject,
  ): Promise<unknown> {
    return logActivity(tx, {
      dealerId: stamp.dealerId,
      actorId: stamp.updatedBy,
      leadId,
      recordType: 'credit_application',
      recordId: applicationId,
      eventCode,
      summary,
      changes,
    });
  }
}
