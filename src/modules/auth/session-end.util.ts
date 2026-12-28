import { SessionEndReason } from '@prisma/client';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';

/** The text the signed-out device shows. */
const END_DETAIL: Readonly<Record<SessionEndReason, string>> = {
  [SessionEndReason.disabled]: MESSAGES.DETAIL.SESSION_DISABLED,
  [SessionEndReason.role_changed]: MESSAGES.DETAIL.SESSION_ROLE_CHANGED,
};

export const ended = (reason: SessionEndReason) =>
  new AppException(ERROR_CODE.SESSION_ENDED, END_DETAIL[reason]);
