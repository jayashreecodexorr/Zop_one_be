import type { MembershipStatus, Prisma } from '@prisma/client';
import type { z } from 'zod';
import type {
  createPlatformUserSchema,
  listPlatformUsersSchema,
  platformUserStatusSchema,
} from './dto/platform-user.dto';

export type ListPlatformUsersDto = z.infer<typeof listPlatformUsersSchema>;
export type CreatePlatformUserDto = z.infer<typeof createPlatformUserSchema>;
export type PlatformUserStatusDto = z.infer<typeof platformUserStatusSchema>;

/** A super admin is a membership without a dealership. */
export const PLATFORM_MEMBER_SELECT = {
  id: true,
  status: true,
  createdAt: true,
  user: { select: { id: true, name: true, email: true, lastLoginAt: true, passwordHash: true } },
} satisfies Prisma.MembershipSelect;

export type PlatformMember = Prisma.MembershipGetPayload<{ select: typeof PLATFORM_MEMBER_SELECT }>;

/** id is the user's id. */
export interface PlatformUser {
  id: string;
  name: string;
  email: string;
  status: MembershipStatus;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export interface CreatedPlatformUser {
  user: PlatformUser;
  emailSent: boolean;
}
