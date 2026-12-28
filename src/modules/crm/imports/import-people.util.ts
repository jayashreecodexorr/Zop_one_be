import { z } from 'zod';
import { LIMITS } from '@common/constants';
import { isPhone, toPhoneKey } from '@common/utils/phone.util';
import { ROW_MESSAGE } from './imports.constants';
import type {
  ImportRecord,
  KnownCustomer,
  PersonInput,
  PersonMatch,
  PersonOrError,
} from './imports.types';

const emailSchema = z.email().max(LIMITS.EMAIL_MAX);

const short = (text: string): string => text.slice(0, LIMITS.NAME_MAX);

/** First and last name from their own columns, else from a full name ("Ana Maria Silva" → Ana / Maria Silva). */
export const personOf = (values: Record<string, string>): PersonOrError => {
  const [first = '', ...rest] = (values.full_name ?? '').split(/\s+/).filter(Boolean);
  const firstName = short(values.first_name || first);
  const lastName = short(values.last_name || rest.join(' '));
  const phone = values.phone ?? '';
  const email = (values.email ?? '').toLowerCase();
  if (!firstName) {
    return { error: ROW_MESSAGE.NAME_MISSING };
  }
  if (!phone && !email) {
    return { error: ROW_MESSAGE.CONTACT_MISSING };
  }
  if (phone && !isPhone(phone)) {
    return { error: ROW_MESSAGE.PHONE_INVALID };
  }
  if (email && !emailSchema.safeParse(email).success) {
    return { error: ROW_MESSAGE.EMAIL_INVALID };
  }
  const phoneKey = phone ? toPhoneKey(phone) : null;
  return {
    person: {
      firstName,
      lastName,
      phone: phone.slice(0, LIMITS.PHONE_MAX) || null,
      phoneKey,
      email: email || null,
    },
  };
};

const keysOf = ({ phoneKey, email }: Pick<PersonInput, 'phoneKey' | 'email'>): string[] => [
  ...(phoneKey ? [`phone:${phoneKey}`] : []),
  ...(email ? [`email:${email}`] : []),
];

/** The phone keys and emails to look up, for one query. */
export const lookupOf = (outcomes: PersonOrError[]) => {
  const people = outcomes.flatMap((outcome) => ('person' in outcome ? [outcome.person] : []));
  return {
    phoneKeys: people.flatMap(({ phoneKey }) => (phoneKey ? [phoneKey] : [])),
    emails: people.flatMap(({ email }) => (email ? [email] : [])),
  };
};

/** Same phone (last 10 digits) or email: a known customer, or a row above (the first row wins). */
export const matchPeople = (
  outcomes: PersonOrError[],
  records: ImportRecord[],
  known: KnownCustomer[],
) => {
  const byKey = new Map<string, KnownCustomer>();
  // known is oldest first, so the oldest customer wins, as in POST /leads
  known.forEach((customer) =>
    keysOf(customer).forEach((key) => byKey.has(key) || byKey.set(key, customer)),
  );
  const firstRows = new Map<string, number>();
  return outcomes.map((outcome, index): PersonMatch => {
    if ('error' in outcome) {
      return { kind: 'error', message: outcome.error };
    }
    const { person } = outcome;
    const keys = keysOf(person);
    const firstRow = keys.map((key) => firstRows.get(key)).find((row) => row !== undefined);
    const row = records[index]?.row ?? 0;
    keys.forEach((key) => firstRows.has(key) || firstRows.set(key, row));
    if (firstRow !== undefined) {
      return { kind: 'repeat', person, firstRow };
    }
    const customer = keys.map((key) => byKey.get(key)).find(Boolean);
    return customer ? { kind: 'known', person, customer } : { kind: 'new', person };
  });
};
