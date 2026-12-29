import { MESSAGES } from '@common/constants';
import { invalid } from '../records/records.util';
import type { DriveRow, DriveState, InterestLookups, InterestRow } from './interests.types';

const PHOTO = 'vehicle_photo';

/** A booked drive has a time, a started one its start, a completed one its end too. */
export const assertDrive = ({ status, scheduledAt, startedAt, completedAt }: DriveState): void => {
  if (status === 'booked' && !scheduledAt) {
    throw invalid(MESSAGES.DETAIL.DRIVE_TIME);
  }
  if ((status === 'in_progress' || status === 'completed') && !startedAt) {
    throw invalid(MESSAGES.DETAIL.DRIVE_START);
  }
  const isEndMissing = status === 'completed' && !completedAt;
  if (isEndMissing || (startedAt && completedAt && completedAt < startedAt)) {
    throw invalid(MESSAGES.DETAIL.DRIVE_END);
  }
};

/** The vehicle and every record under it, for its files, notes and activity. */
export const recordIdsOf = ({ id, testDrives, worksheets }: InterestRow): string[] => [
  id,
  ...testDrives.map((drive) => drive.id),
  ...worksheets.flatMap(({ versions }) => versions.map((version) => version.id)),
];

const toDrive = (drive: DriveRow, nameOf: InterestLookups['nameOf']) => ({
  id: drive.id,
  appointmentId: drive.appointmentId,
  status: drive.status,
  scheduledAt: drive.scheduledAt,
  startedAt: drive.startedAt,
  completedAt: drive.completedAt,
  employeeId: drive.employeeId,
  employeeName: nameOf(drive.employeeId),
  feedback: drive.feedback,
  rowVersion: drive.rowVersion,
});

export const toInterest = (row: InterestRow, lookups: InterestLookups) => {
  const { inventory, files, noteCounts, activityRecords, nameOf, tradeIn } = lookups;
  const ids = recordIdsOf(row);
  const own = files.filter(({ recordId }) => ids.includes(recordId));
  const stock = row.vehicle?.photos.length ? row.vehicle.photos : [row.vehicle?.imageUrl];
  return {
    id: row.id,
    leadId: row.leadId,
    isPrimary: row.isPrimary,
    name: row.name,
    inventoryVehicleId: row.inventoryVehicleId,
    inventory: (row.inventoryVehicleId && inventory.get(row.inventoryVehicleId)) || null,
    vin: row.vehicle?.vin ?? null,
    status: row.status,
    interestLevel: row.interestLevel,
    addedAt: row.createdAt,
    addedBy: nameOf(row.createdBy),
    inquiryId: row.inquiryId,
    feedback: row.feedback,
    endReason: row.endReason,
    photos: [
      ...stock.filter((url) => !!url),
      ...own.filter(({ category }) => category === PHOTO).map(({ url }) => url),
    ],
    notesCount: ids.reduce((sum, id) => sum + (noteCounts.get(id) ?? 0), 0),
    documentsCount: own.filter(({ category }) => category !== PHOTO).length,
    activityCount: activityRecords.filter((id) => ids.includes(id)).length,
    testDrives: row.testDrives.map((drive) => toDrive(drive, nameOf)),
    tradeIn,
    rowVersion: row.rowVersion,
  };
};
