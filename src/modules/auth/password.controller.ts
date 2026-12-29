import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { HTTP_STATUS, LIMITS, MESSAGES } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import type { RequestUser } from '@common/types/request-user.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { CurrentUser, Public } from '@middleware/auth.decorators';
import { ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { AUTH_API } from './auth.constants';
import type {
  ChangePasswordDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  VerifyResetCodeDto,
} from './auth.types';
import { changePasswordSchema } from './dto/change-password.dto';
import { forgotPasswordSchema } from './dto/forgot-password.dto';
import { resetPasswordSchema } from './dto/reset-password.dto';
import { verifyResetCodeSchema } from './dto/verify-reset-code.dto';
import { PasswordService } from './password.service';

@ApiTags(AUTH_API.TAG)
@Controller(AUTH_API.ROUTE)
export class PasswordController {
  constructor(private readonly passwordService: PasswordService) {}

  @Public()
  @Post(AUTH_API.FORGOT_PASSWORD)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: AUTH_API.SUMMARY.FORGOT_PASSWORD, body: forgotPasswordSchema })
  async forgot(@Body(new ZodValidationPipe(forgotPasswordSchema)) dto: ForgotPasswordDto) {
    const token = await this.passwordService.forgot(dto);
    return new ApiResult({ token, expiresIn: LIMITS.OTP_SECONDS }, MESSAGES.SUCCESS.RESET_OTP_SENT);
  }

  @Public()
  @Post(AUTH_API.VERIFY_RESET_CODE)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: AUTH_API.SUMMARY.VERIFY_RESET_CODE, body: verifyResetCodeSchema })
  async verify(@Body(new ZodValidationPipe(verifyResetCodeSchema)) dto: VerifyResetCodeDto) {
    await this.passwordService.verifyCode(dto);
    return null;
  }

  @Public()
  @Post(AUTH_API.RESET_PASSWORD)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: AUTH_API.SUMMARY.RESET_PASSWORD, body: resetPasswordSchema })
  async reset(@Body(new ZodValidationPipe(resetPasswordSchema)) dto: ResetPasswordDto) {
    await this.passwordService.reset(dto);
    return new ApiResult(null, MESSAGES.SUCCESS.PASSWORD_RESET);
  }

  @Post(AUTH_API.CHANGE_PASSWORD)
  @HttpCode(HTTP_STATUS.OK)
  @ApiBearerAuth()
  @ApiDocs({ summary: AUTH_API.SUMMARY.CHANGE_PASSWORD, body: changePasswordSchema })
  async change(
    @Body(new ZodValidationPipe(changePasswordSchema)) dto: ChangePasswordDto,
    @CurrentUser() user: RequestUser,
  ) {
    await this.passwordService.change(user, dto);
    return new ApiResult(null, MESSAGES.SUCCESS.PASSWORD_CHANGED);
  }
}
