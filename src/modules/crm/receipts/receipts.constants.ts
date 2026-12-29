export const RECEIPTS_API = {
  TAG: 'CRM: receipts',
  LEAD: 'leads/:id/receipts',
  ONE: 'receipts/:id',
  ID: 'id',
  SUMMARY: {
    LIST: 'Money received on the lead, newest first, with the verified totals',
    CREATE:
      'Record a payment or a refund; the same store, source and external_ref returns the saved receipt',
    UPDATE:
      'Verify or void a receipt, or move its money to another vehicle of the lead with a note',
  },
} as const;

export const RECEIPT_SOURCES = ['dms', 'accounting', 'manual'] as const;
export const RECEIPT_KINDS = ['deposit', 'down_payment', 'refund'] as const;
export const RECEIPT_STATUSES = ['pending', 'verified', 'voided'] as const;
