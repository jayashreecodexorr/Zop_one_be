import type {
  CustomerUpdate,
  ImportRecord,
  ImportRowCheck,
  ImportRowResult,
  KnownCustomer,
  PersonInput,
  PersonMatch,
} from './imports.types';

/** One row of the check, with the file text of the row. */
export const rowCheck = (
  { row, values }: ImportRecord,
  result: ImportRowResult,
  message: string | null = null,
): ImportRowCheck => ({ row, values, result, message });

/** The check of a person row; an error match carries its own message. */
export const personCheck = (
  record: ImportRecord,
  match: PersonMatch,
  result: ImportRowResult,
  message: string | null = null,
): ImportRowCheck => rowCheck(record, result, match.kind === 'error' ? match.message : message);

/** The name from the file; a phone or email is added only where the customer has none. */
export const customerUpdate = (person: PersonInput, customer: KnownCustomer): CustomerUpdate => ({
  id: customer.id,
  data: {
    firstName: person.firstName,
    ...(person.lastName ? { lastName: person.lastName } : {}),
    ...(!customer.phoneKey && person.phone
      ? { phone: person.phone, phoneKey: person.phoneKey }
      : {}),
    ...(!customer.email && person.email ? { email: person.email } : {}),
  },
});
