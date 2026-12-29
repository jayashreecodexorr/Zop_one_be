import { Injectable } from '@nestjs/common';
import { RoleLevel } from '@prisma/client';
import { ERROR_CODE, VIEW_PERMISSIONS } from '@common/constants';
import type { RequestUser } from '@common/types/request-user.types';
import { AppException } from '@common/utils/app.exception';
import { hashPassword, verifyPassword } from '@common/utils/password.util';
import { RolesService } from '@modules/roles/roles.service';
import { AuthRepository } from './auth.repository';
import type {
  ClientInfo,
  CreatedSuperAdmin,
  CurrentUserProfile,
  LoginDto,
  SignupDto,
  TokenPair,
} from './auth.types';
import { SessionService } from './session.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly sessionService: SessionService,
    private readonly rolesService: RolesService,
  ) {}

  /** Only the first super admin signs up; later ones are invited from the Master Panel. */
  async signup({ password, ...dto }: SignupDto): Promise<CreatedSuperAdmin> {
    const role = await this.rolesService.getLockedRole(RoleLevel.PLATFORM);
    const passwordHash = await hashPassword(password);
    const user = await this.authRepository.createFirstSuperAdmin({ ...dto, passwordHash }, role.id);
    if (!user) {
      throw new AppException(ERROR_CODE.INVALID_STATE);
    }
    return user;
  }

  async login(dto: LoginDto, client: ClientInfo): Promise<TokenPair> {
    return this.sessionService.start(await this.verifyLogin(dto), client);
  }

  /** The id of the user of this email and password. */
  async verifyLogin({ email, password }: LoginDto): Promise<string> {
    const user = await this.authRepository.findLoginUser(email);
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      throw new AppException(ERROR_CODE.INVALID_CREDENTIALS);
    }
    return user.id;
  }

  /** In a view the role is the super admin's own, and the dealership the one being viewed. */
  async me({
    userId,
    roleId,
    platformRoleId,
    dealerId,
    type,
  }: RequestUser): Promise<CurrentUserProfile> {
    const profile = await this.authRepository.findProfile(
      userId,
      platformRoleId ?? roleId,
      dealerId,
    );
    if (!profile) {
      throw new AppException(ERROR_CODE.AUTH_INVALID);
    }
    return type === 'view'
      ? { ...profile, permissions: [...VIEW_PERMISSIONS], isReadOnly: true }
      : { ...profile, isReadOnly: false };
  }
}
