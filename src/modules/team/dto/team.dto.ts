import { z } from 'zod';
import { LIMITS, MESSAGES } from '@common/constants';
import { emailSchema } from '@modules/auth/dto/login.dto';
import { TEAM_LIMITS } from '../team.constants';

const ids = z
  .array(z.uuid())
  .max(TEAM_LIMITS.MEMBERS_MAX)
  .transform((list) => [...new Set(list)]);

export const inviteMemberSchema = z.strictObject({
  name: z.string().trim().min(1).max(LIMITS.NAME_MAX),
  email: emailSchema,
  roleId: z.uuid(),
  teamIds: ids.default([]),
});

export const updateMemberSchema = z
  .strictObject({ roleId: z.uuid(), teamIds: ids })
  .partial()
  .refine((body) => Object.keys(body).length > 0, { message: MESSAGES.DETAIL.UPDATE_EMPTY });

export const disableMemberSchema = z.strictObject({ reassignToId: z.uuid().nullable() });

export const reassignLeadsSchema = z.strictObject({ toUserId: z.uuid() });

export const teamSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(TEAM_LIMITS.NAME_MAX),
    leadUserId: z.uuid().nullable(),
    memberIds: ids,
  })
  .refine(({ leadUserId, memberIds }) => !leadUserId || memberIds.includes(leadUserId), {
    message: MESSAGES.DETAIL.TEAM_LEAD_NOT_MEMBER,
    path: ['leadUserId'],
  });
