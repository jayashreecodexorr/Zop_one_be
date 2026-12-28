import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { LIMITS } from '@common/constants';
import { APP_CONFIG } from '@config/app.config';
import { RolesModule } from '@modules/roles/roles.module';
import { AuthController } from './auth.controller';
import { AuthRepository } from './auth.repository';
import { AuthService } from './auth.service';
import { PasswordController } from './password.controller';
import { PasswordRepository } from './password.repository';
import { PasswordService } from './password.service';
import { LiveSessionService } from './live-session.service';
import { SessionRepository } from './session.repository';
import { SessionService } from './session.service';

@Module({
  imports: [
    RolesModule,
    JwtModule.register({
      global: true,
      secret: APP_CONFIG.jwtAccessSecret,
      signOptions: { expiresIn: LIMITS.ACCESS_TOKEN_SECONDS, algorithm: APP_CONFIG.jwtAlgorithm },
      verifyOptions: { algorithms: [APP_CONFIG.jwtAlgorithm] },
    }),
  ],
  controllers: [AuthController, PasswordController],
  providers: [
    AuthService,
    AuthRepository,
    PasswordService,
    PasswordRepository,
    SessionService,
    SessionRepository,
    LiveSessionService,
  ],
  exports: [AuthService, SessionService, LiveSessionService],
})
export class AuthModule {}
