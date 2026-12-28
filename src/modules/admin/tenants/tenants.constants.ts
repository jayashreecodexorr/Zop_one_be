export const TENANTS_API = {
  TAG: 'Admin: dealerships',
  ROUTE: 'admin/tenants',
  ID: 'id',
  BY_ID: ':id',
  STATUS: ':id/status',
  RESEND_INVITE: ':id/resend-invite',
  LOGO: 'logo',
  SUMMARY: {
    LIST: 'Dealerships, newest first. search matches the name and the owner name, email and phone',
    GET: 'One dealership with its location',
    CREATE:
      'Create a dealership with its one location and email an invite to the owner. The owner email must not be a login yet',
    UPDATE:
      'Edit a dealership and its location. A new owner email is invited while the owner has not accepted',
    STATUS: 'Suspend or activate a dealership. Not possible while the owner has not accepted',
    DELETE: 'Delete a dealership (soft delete). Its name can be used again',
    RESEND_INVITE: 'Email a new invite to the owner. Older links stop working',
    LOGO: 'Upload a logo (multipart field file): PNG, JPG or WebP up to 2 MB. Returns its logoUrl',
  },
} as const;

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
