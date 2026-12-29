export const COMMUNICATIONS_API = {
  TAG: 'CRM: conversation',
  LEAD: 'leads/:id/communications',
  ONE: 'communications/:id',
  ID: 'id',
  SUMMARY: {
    LIST: 'Messages and calls of a lead, the oldest first; channel shows one of them',
    CREATE:
      'Record a message or a call. Nothing is sent to the customer yet: no provider is connected. The same provider_message_id returns the saved record',
    UPDATE: 'Delivery status of a message, or result, length and recording of a call',
  },
} as const;

export const CHANNELS = ['sms', 'call', 'email', 'whatsapp', 'instagram', 'facebook'] as const;
export const DIRECTIONS = ['inbound', 'outbound'] as const;
export const DELIVERY_STATUSES = [
  'queued',
  'sent',
  'delivered',
  'read',
  'failed',
  'received',
] as const;
export const CALL_RESULTS = [
  'connected',
  'missed',
  'no_answer',
  'busy',
  'voicemail',
  'failed',
] as const;
export const COMMUNICATION_LIMITS = { FILES_MAX: 10, DURATION_MAX: 86_400 } as const;
