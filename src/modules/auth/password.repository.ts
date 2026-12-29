import { Injectable } from '@nestjs/common';
import { UserStatus } from '@prisma/client';
import { LIMITS } from '@common/constants';
import { PrismaService } from '@database/prisma.service';
import type { NewPasswordReset, ResetUser } from './auth.types';

/** A new password also stops the links other logins saved to this account. */
const newPassword = (passwordHash: string) => ({
  passwordHash,
  credentialVersion: { increment: 1 },
});

@Injectable()
export class PasswordRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Only an active user who has set a password can reset it. */
  findResetUser(email: string): Promise<ResetUser | null> {
    return this.prisma.user.findFirst({
      where: { email, status: UserStatus.ACTIVE, passwordHash: { not: null } },
      select: { id: true, name: true, email: true },
    });
  }

  async findPasswordHash(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    return user?.passwordHash ?? null;
  }

  /** Returns false when the user already asked for too many OTPs. The user row is locked to count safely. */
  createReset(reset: NewPasswordReset): Promise<boolean> {
    const { userId } = reset;
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
      await tx.passwordToken.deleteMany({ where: { userId, expiresAt: { lte: new Date() } } });
      if ((await tx.passwordToken.count({ where: { userId } })) >= LIMITS.OTP_SENDS) {
        return false;
      }
      await tx.passwordToken.create({ data: reset });
      return true;
    });
  }

  /** Counts the try before the OTP is compared, so parallel guesses cannot pass the limit. */
  async takeOtpAttempt(tokenHash: string): Promise<string | null> {
    const now = new Date();
    const [link] = await this.prisma.passwordToken.updateManyAndReturn({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: { gt: now },
        otpExpiresAt: { gt: now },
        otpAttempts: { lt: LIMITS.OTP_ATTEMPTS },
      },
      data: { otpAttempts: { increment: 1 } },
      select: { otpHash: true },
    });
    return link?.otpHash ?? null;
  }

  async giveBackOtpAttempt(tokenHash: string): Promise<void> {
    await this.prisma.passwordToken.updateMany({
      where: { tokenHash, otpAttempts: { gt: 0 } },
      data: { otpAttempts: { decrement: 1 } },
    });
  }

  /** Saves the password of a verified OTP and logs out all devices. False when the OTP was used meanwhile. */
  confirmReset(tokenHash: string, otpHash: string, passwordHash: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const [link] = await tx.passwordToken.updateManyAndReturn({
        where: { tokenHash, otpHash, usedAt: null },
        data: { usedAt: new Date(), otpHash: null },
        select: { userId: true },
      });
      if (!link) {
        return false;
      }
      const { userId } = link;
      const now = new Date();
      await tx.user.update({ where: { id: userId }, data: newPassword(passwordHash) });
      await tx.passwordToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } });
      await tx.refreshSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
      return true;
    });
  }

  /** Saves the new password and logs out every other device of the user. */
  async change(userId: string, passwordHash: string, keepSessionId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: newPassword(passwordHash) }),
      this.prisma.refreshSession.updateMany({
        where: { userId, revokedAt: null, id: { not: keepSessionId } },
        data: { revokedAt: new Date() },
      }),
    ]);
  }
}
