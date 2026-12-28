import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { HTTP_STATUS, LIMITS, MESSAGES } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import type { RequestUser } from '@common/types/request-user.types';
import { REFRESH_COOKIE } from '@config/app.config';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { CurrentUser, Public } from '@middleware/auth.decorators';
import { ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { AUTH_API } from './auth.constants';
import { AuthService } from './auth.service';
import type { ClientInfo, LoginDto, LoginResult, SignupDto, TokenPair } from './auth.types';
import { loginSchema } from './dto/login.dto';
import { signupSchema } from './dto/signup.dto';
import { SessionService } from './session.service';

@ApiTags(AUTH_API.TAG)
@Controller(AUTH_API.ROUTE)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessionService: SessionService,
  ) {}

  @Public()
  @Post(AUTH_API.SIGNUP)
  @ApiDocs({ summary: AUTH_API.SUMMARY.SIGNUP, body: signupSchema })
  async signup(@Body(new ZodValidationPipe(signupSchema)) dto: SignupDto) {
    return new ApiResult(await this.authService.signup(dto), MESSAGES.SUCCESS.SIGNED_UP);
  }

  @Public()
  @Post(AUTH_API.LOGIN)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: AUTH_API.SUMMARY.LOGIN, body: loginSchema })
  async login(
    @Body(new ZodValidationPipe(loginSchema)) dto: LoginDto,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const tokens = await this.authService.login(dto, this.clientInfo(request));
    return new ApiResult(this.sendTokens(reply, tokens), MESSAGES.SUCCESS.LOGGED_IN);
  }

  @Public()
  @Post(AUTH_API.REFRESH)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: AUTH_API.SUMMARY.REFRESH })
  async refresh(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    const oldToken = request.cookies[REFRESH_COOKIE.name];
    const tokens = await this.sessionService.refresh(oldToken, this.clientInfo(request));
    return this.sendTokens(reply, tokens);
  }

  /** Public, so a user can log out even after the access token has expired. */
  @Public()
  @Post(AUTH_API.LOGOUT)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: AUTH_API.SUMMARY.LOGOUT })
  async logout(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    await this.sessionService.logout(request.cookies[REFRESH_COOKIE.name]);
    reply.clearCookie(REFRESH_COOKIE.name, REFRESH_COOKIE.options);
    return new ApiResult(null, MESSAGES.SUCCESS.LOGGED_OUT);
  }

  @Get(AUTH_API.ME)
  @ApiBearerAuth()
  @ApiDocs({ summary: AUTH_API.SUMMARY.ME })
  me(@CurrentUser() user: RequestUser) {
    return this.authService.me(user);
  }

  private clientInfo(request: FastifyRequest): ClientInfo {
    const device = request.headers['user-agent']?.slice(0, LIMITS.DEVICE_MAX) ?? null;
    return { device, ip: request.ip };
  }

  private sendTokens(reply: FastifyReply, { accessToken, refreshToken }: TokenPair): LoginResult {
    reply.setCookie(REFRESH_COOKIE.name, refreshToken, {
      ...REFRESH_COOKIE.options,
      maxAge: LIMITS.REFRESH_TOKEN_SECONDS,
    });
    return { accessToken, expiresIn: LIMITS.ACCESS_TOKEN_SECONDS };
  }
}
