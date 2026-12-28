/** "  Cardora   Brampton " and "cardora brampton" give the same key, so a name is saved once. */
export const toNameKey = (name: string): string => name.trim().replace(/\s+/g, ' ').toLowerCase();

/** Removes extra spaces but keeps the case the user typed. */
export const cleanName = (name: string): string => name.trim().replace(/\s+/g, ' ');
