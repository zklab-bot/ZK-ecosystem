import { gmailService } from '../services/email/gmail.service';
import { logger } from '../core/logger';

interface EmailJobData {
  type: 'send-email' | 'send-report' | 'send-notification';
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{
    filename: string;
    content: string; // Base64 encoded
    contentType?: string;
  }>;
  replyTo?: string;
  metadata?: Record<string, unknown>;
}

export async function processEmailJob(
  data: EmailJobData
): Promise<{ messageId: string }> {
  logger.info('Processing email job', { type: data.type, to: data.to });

  try {
    // Convert base64 attachments back to buffers
    const attachments = data.attachments?.map((att) => ({
      filename: att.filename,
      content: Buffer.from(att.content, 'base64'),
      contentType: att.contentType,
    }));

    const result = await gmailService.sendEmail({
      to: data.to,
      subject: data.subject,
      html: data.html,
      text: data.text,
      attachments,
      replyTo: data.replyTo,
    });

    logger.info('Email job completed', {
      type: data.type,
      messageId: result.messageId,
    });

    return result;
  } catch (error) {
    logger.error('Email job failed', {
      type: data.type,
      to: data.to,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    throw error;
  }
}
