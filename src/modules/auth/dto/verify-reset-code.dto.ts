import { resetPasswordSchema } from './reset-password.dto';

export const verifyResetCodeSchema = resetPasswordSchema.omit({ password: true });
