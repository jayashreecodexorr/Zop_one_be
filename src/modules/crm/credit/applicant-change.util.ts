import { encryptText } from '@common/utils/encryption.util';
import { CREDIT_LIMITS } from './credit.constants';
import type { ApplicantChange, ApplicantData, UpdateApplicantDto } from './credit.types';

/** Encrypted with its last digits for the mask; an empty value removes both. */
const secret = (value: string | null, shown: number) => ({
  saved: value && encryptText(value),
  last: value && value.slice(-shown),
});

/** Splits a body into columns and lists; SIN and licence number leave here encrypted only. */
export const toApplicantChange = ({
  sin,
  licenceNumber,
  addresses,
  employment,
  ...fields
}: UpdateApplicantDto): ApplicantChange => {
  const data: ApplicantData = { ...fields };
  if (sin !== undefined) {
    const { saved, last } = secret(sin, CREDIT_LIMITS.SIN_SHOWN);
    Object.assign(data, { sin: saved, sinLast: last });
  }
  if (licenceNumber !== undefined) {
    const { saved, last } = secret(licenceNumber, CREDIT_LIMITS.LICENCE_SHOWN);
    Object.assign(data, { licenceNumber: saved, licenceLast: last });
  }
  if (fields.consentStatus) {
    data.consentAt = new Date();
  }
  return { data, addresses, employment };
};
