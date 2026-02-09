import nodemailer, { Transporter } from 'nodemailer';
import { logger } from '../../core/logger';

interface EmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer | string;
    contentType?: string;
  }>;
  replyTo?: string;
}

export class GmailService {
  private transporter: Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    });
  }

  async sendEmail(options: EmailOptions): Promise<{ messageId: string }> {
    try {
      const from = process.env.EMAIL_FROM || process.env.GMAIL_USER;

      const info = await this.transporter.sendMail({
        from: `ZK Ecosystem <${from}>`,
        to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
        attachments: options.attachments,
        replyTo: options.replyTo,
      });

      logger.info('Email sent', {
        messageId: info.messageId,
        to: options.to,
        subject: options.subject,
      });

      return { messageId: info.messageId };
    } catch (error) {
      logger.error('Failed to send email', {
        error: error instanceof Error ? error.message : 'Unknown error',
        to: options.to,
        subject: options.subject,
      });
      throw error;
    }
  }

  async sendLeadReport(
    to: string,
    reportBuffer: Buffer,
    leadsCount: number
  ): Promise<{ messageId: string }> {
    return this.sendEmail({
      to,
      subject: `Lead Report - ${leadsCount} leads found`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #16213e;">Lead Report</h2>
          <p>Your lead discovery has completed.</p>
          <div style="background: #f0f0f0; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <strong>Results:</strong> ${leadsCount} leads found
          </div>
          <p>Please find the detailed report attached.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
          <p style="color: #999; font-size: 12px;">ZK Ecosystem - Automated Report</p>
        </div>
      `,
      attachments: [
        {
          filename: `lead-report-${Date.now()}.pdf`,
          content: reportBuffer,
          contentType: 'application/pdf',
        },
      ],
    });
  }

  async sendExecutionNotification(
    to: string,
    executionId: string,
    status: string,
    details?: string
  ): Promise<{ messageId: string }> {
    const statusColor = status === 'completed' ? '#28a745' : '#dc3545';

    return this.sendEmail({
      to,
      subject: `Execution ${status}: ${executionId}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #16213e;">Execution Update</h2>
          <p>Execution <strong>${executionId}</strong> has been updated.</p>
          <div style="background: ${statusColor}; color: white; padding: 10px 15px; border-radius: 8px; display: inline-block; margin: 10px 0;">
            Status: ${status.toUpperCase()}
          </div>
          ${details ? `<p style="margin-top: 15px;">${details}</p>` : ''}
          <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
          <p style="color: #999; font-size: 12px;">ZK Ecosystem - Automated Notification</p>
        </div>
      `,
    });
  }

  async verifyConnection(): Promise<boolean> {
    try {
      await this.transporter.verify();
      logger.info('Gmail SMTP connection verified');
      return true;
    } catch (error) {
      logger.error('Gmail SMTP verification failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  }
}

export const gmailService = new GmailService();
