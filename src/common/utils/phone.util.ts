const PHONE_KEY_DIGITS = 10;

/** The last 10 digits, so "+1 (416) 555-0199" and "4165550199" find the same person. */
export const toPhoneKey = (phone: string): string =>
  phone.replace(/\D/g, '').slice(-PHONE_KEY_DIGITS);

/** A phone needs at least 10 digits. */
export const isPhone = (phone: string): boolean => toPhoneKey(phone).length === PHONE_KEY_DIGITS;
