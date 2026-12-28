import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { MAIL_CONFIG } from '@config/app.config';
import { inviteMail, itemsMail, otpMail } from './mail.templates';
import type { InviteMail, ItemsMail, MailContent, OtpMail } from './mail.types';

@Injectable()
export class MailService implements OnModuleDestroy {
  private readonly logger = new Logger(MailService.name);
  private readonly transport = createTransport(MAIL_CONFIG.smtp);

  onModuleDestroy(): void {
    this.transport.close();
  }

  sendInvite(mail: InviteMail): Promise<boolean> {
    return this.send(mail.to, inviteMail(mail));
  }

  sendOtp(mail: OtpMail): Promise<boolean> {
    return this.send(mail.to, otpMail(mail));
  }

  sendItems(mail: ItemsMail): Promise<boolean> {
    return this.send(mail.to, itemsMail(mail));
  }

  /** Returns false instead of failing: the data is already saved and the mail can be sent again. */
  private async send(to: string, content: MailContent): Promise<boolean> {
    try {
      await this.transport.sendMail({ from: MAIL_CONFIG.from, to, ...content });
      return true;
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : error);
      return false;
    }
  }
}
