import puppeteer, { Browser, PDFOptions } from 'puppeteer';
import path from 'path';
import fs from 'fs/promises';
import { logger } from '../../core/logger';

interface PdfGenerationOptions {
  html: string;
  filename?: string;
  format?: 'A4' | 'Letter' | 'Legal';
  landscape?: boolean;
  margin?: {
    top?: string;
    bottom?: string;
    left?: string;
    right?: string;
  };
  headerTemplate?: string;
  footerTemplate?: string;
  displayHeaderFooter?: boolean;
}

export class PdfGeneratorService {
  private browser: Browser | null = null;

  private async getBrowser(): Promise<Browser> {
    if (!this.browser || !this.browser.connected) {
      this.browser = await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
        ],
      });
      logger.info('Puppeteer browser launched');
    }
    return this.browser;
  }

  async generatePdf(options: PdfGenerationOptions): Promise<Buffer> {
    const browser = await this.getBrowser();
    const page = await browser.newPage();

    try {
      await page.setContent(options.html, { waitUntil: 'networkidle0' });

      const pdfOptions: PDFOptions = {
        format: options.format || 'A4',
        landscape: options.landscape || false,
        printBackground: true,
        margin: options.margin || {
          top: '20mm',
          bottom: '20mm',
          left: '15mm',
          right: '15mm',
        },
        displayHeaderFooter: options.displayHeaderFooter || false,
        ...(options.headerTemplate && { headerTemplate: options.headerTemplate }),
        ...(options.footerTemplate && { footerTemplate: options.footerTemplate }),
      };

      const pdfBuffer = await page.pdf(pdfOptions);

      logger.info('PDF generated', { format: pdfOptions.format });
      return Buffer.from(pdfBuffer);
    } finally {
      await page.close();
    }
  }

  async generateAndSave(options: PdfGenerationOptions): Promise<string> {
    const buffer = await this.generatePdf(options);

    const uploadDir = process.env.UPLOAD_DIR || './uploads';
    const pdfDir = path.join(uploadDir, 'pdfs');
    await fs.mkdir(pdfDir, { recursive: true });

    const filename = options.filename || `report-${Date.now()}.pdf`;
    const filePath = path.join(pdfDir, filename);

    await fs.writeFile(filePath, buffer);

    logger.info('PDF saved', { filePath, size: buffer.length });
    return filePath;
  }

  async generateLeadReport(leads: Array<Record<string, unknown>>): Promise<Buffer> {
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: Arial, sans-serif; margin: 0; padding: 20px; color: #333; }
          h1 { color: #1a1a2e; border-bottom: 2px solid #16213e; padding-bottom: 10px; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th { background: #16213e; color: white; padding: 12px 8px; text-align: left; font-size: 12px; }
          td { padding: 10px 8px; border-bottom: 1px solid #eee; font-size: 11px; }
          tr:nth-child(even) { background: #f8f9fa; }
          .header { display: flex; justify-content: space-between; align-items: center; }
          .meta { color: #666; font-size: 12px; }
          .footer { margin-top: 30px; text-align: center; color: #999; font-size: 10px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>Lead Report</h1>
          <div class="meta">Generated: ${new Date().toLocaleDateString()}</div>
        </div>
        <p class="meta">Total leads: ${leads.length}</p>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Company</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${leads
              .map(
                (lead, i) => `
              <tr>
                <td>${i + 1}</td>
                <td>${lead.name || '-'}</td>
                <td>${lead.email || '-'}</td>
                <td>${lead.phone || '-'}</td>
                <td>${lead.company || '-'}</td>
                <td>${lead.status || 'new'}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
        <div class="footer">ZK Ecosystem - Confidential</div>
      </body>
      </html>
    `;

    return this.generatePdf({ html });
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      logger.info('Puppeteer browser closed');
    }
  }
}

export const pdfGeneratorService = new PdfGeneratorService();
