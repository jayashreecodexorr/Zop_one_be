import { Injectable } from '@nestjs/common';
import { ERROR_CODE, LIMITS, MESSAGES } from '@common/constants';
import type { RequestUser } from '@common/types/request-user.types';
import { AppException } from '@common/utils/app.exception';
import { hashPassword, verifyPassword } from '@common/utils/password.util';
import {
  expiresIn,
  generateOtp,
  generateToken,
  hashOtp,
  hashToken,
} from '@common/utils/token.util';
import { MailService } from '@modules/mail/mail.service';
import type {
  ChangePasswordDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  VerifyResetCodeDto,
} from './auth.types';
import { PasswordRepository } from './password.repository';

@Injectable()
export class PasswordService {
  constructor(
    private readonly passwordRepository: PasswordRepository,
    private readonly mailService: MailService,
  ) {}

  /** Always returns a token and never waits for the mail, so nobody can find out which emails exist. */
  async forgot({ email }: ForgotPasswordDto): Promise<string> {
    const token = generateToken();
    const user = await this.passwordRepository.findResetUser(email);
    if (user) {
      const otp = generateOtp();
      const isCreated = await this.passwordRepository.createReset({
        userId: user.id,
        tokenHash: hashToken(token),
        otpHash: hashOtp(otp, token),
        otpExpiresAt: expiresIn(LIMITS.OTP_SECONDS),
        expiresAt: expiresIn(LIMITS.PASSWORD_RESET_SECONDS),
      });
      if (isCreated) {
        void this.mailService.sendOtp({ to: user.email, name: user.name, otp });
      }
    }
    return token;
  }

  /** Checks the OTP before the new password is asked. A right OTP does not use up a try. */
  async verifyCode(dto: VerifyResetCodeDto): Promise<void> {
    await this.checkOtp(dto);
    await this.passwordRepository.giveBackOtpAttempt(hashToken(dto.token));
  }

  async reset({ token, otp, password }: ResetPasswordDto): Promise<void> {
    const tokenHash = hashToken(token);
    const expected = await this.checkOtp({ token, otp });
    const passwordHash = await hashPassword(password);
    if (!(await this.passwordRepository.confirmReset(tokenHash, expected, passwordHash))) {
      throw new AppException(ERROR_CODE.OTP_EXPIRED);
    }
  }

  async change(
    { userId, sessionId, originUserId }: RequestUser,
    { currentPassword, newPassword }: ChangePasswordDto,
  ): Promise<void> {
    if (originUserId) {
      throw new AppException(ERROR_CODE.FORBIDDEN, MESSAGES.DETAIL.LINKED_PASSWORD);
    }
    const currentHash = await this.passwordRepository.findPasswordHash(userId);
    if (!(await verifyPassword(currentPassword, currentHash))) {
      throw new AppException(ERROR_CODE.VALIDATION_FAILED, MESSAGES.DETAIL.CURRENT_PASSWORD_WRONG);
    }
    if (newPassword === currentPassword) {
      throw new AppException(ERROR_CODE.VALIDATION_FAILED, MESSAGES.DETAIL.PASSWORD_SAME);
    }
    await this.passwordRepository.change(userId, await hashPassword(newPassword), sessionId);
  }

  /** Counts the try and returns the hash of the right OTP. */
  private async checkOtp({ token, otp }: VerifyResetCodeDto): Promise<string> {
    const expected = await this.passwordRepository.takeOtpAttempt(hashToken(token));
    if (!expected) {
      throw new AppException(ERROR_CODE.OTP_EXPIRED);
    }
    if (expected !== hashOtp(otp, token)) {
      throw new AppException(ERROR_CODE.OTP_INVALID);
    }
    return expected;
  }
}
