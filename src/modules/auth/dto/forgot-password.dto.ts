import { loginSchema } from './login.dto';

export const forgotPasswordSchema = loginSchema.pick({ email: true });
