export const TENANTS_API = {
  TAG: 'Admin: dealerships',
  ROUTE: 'admin/tenants',
  ID: 'id',
  BY_ID: ':id',
  STATUS: ':id/status',
  RESEND_INVITE: ':id/resend-invite',
  LOGO: 'logo',
  STATS: 'stats',
  SUMMARY: {
    LIST: 'Dealerships, newest first. search matches the name and the owner name, email and phone',
    STATS: 'How many dealerships there are, in total and by status',
    GET: 'One dealership with its location',
    CREATE:
      'Create a dealership with its one location and email an invite to the owner. The owner email must not be a login yet. With send_invite false no email is sent: the dealership is active and the owner logs in with initial_password',
    UPDATE:
      'Edit a dealership and its location. A new owner email is invited while the owner has not accepted',
    STATUS:
      'Deactivate, activate or delete a dealership. delete removes it for good with all its data, files and logins, and only works while the dealership is deactivated or invited. deactivate and activate do not work while the owner has not accepted',
    RESEND_INVITE: 'Email a new invite to the owner. Older links stop working',
    LOGO: 'Upload a logo (multipart field file): PNG, JPG or WebP up to 2 MB. Returns its logoUrl',
  },
} as const;

/** What PATCH /admin/tenants/:id/status can do. */
export const TENANT_ACTION = {
  DEACTIVATE: 'deactivate',
  ACTIVATE: 'activate',
  DELETE: 'delete',
} as const;

/** A dealership can have many rows, so deleting it may take longer than Prisma's 5 seconds. */
export const ERASE_TRANSACTION = { maxWait: 10_000, timeout: 60_000 } as const;

export const LOGO_FIELD = 'file';

/** The first bytes of each accepted image type; the file name and the browser's type are not trusted. */
export const LOGO_SIGNATURES = [
  { extension: 'png', parts: [{ offset: 0, bytes: Buffer.from('89504e470d0a1a0a', 'hex') }] },
  { extension: 'jpg', parts: [{ offset: 0, bytes: Buffer.from('ffd8ff', 'hex') }] },
  {
    extension: 'webp',
    parts: [
      { offset: 0, bytes: Buffer.from('52494646', 'hex') },
      { offset: 8, bytes: Buffer.from('57454250', 'hex') },
    ],
  },
];

/** The DMS cannot be connected yet, so every dealership answers this. */
export const DMS_NOT_CONNECTED = 'not_connected';
