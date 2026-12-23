import { app, ipcMain, BrowserWindow, dialog, shell } from 'electron';
import fs from 'fs';
import path from 'path';
import bwipjs from 'bwip-js';
import { getDb } from '../db/database';
import { getLogoDataUri } from './logo';
import { DEVELOPER_CREDIT } from '../../shared/developer';

/** Escape user-entered text before interpolating it into print HTML. */
function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSettings(): Record<string, string> {
  const rows = getDb()
    .prepare('SELECT key, value FROM app_settings')
    .all() as Array<{ key: string; value: string }>;
  const s: Record<string, string> = {};
  for (const r of rows) s[r.key] = r.value;
  return s;
}

/** Puts a phone number on its own line. Expects already-escaped text. */
function phoneOnNewLine(text: string): string {
  return text.replace(/(\S)\s+(\+?\d[\d ()-]{7,}\d)/g, '$1<br>$2');
}

type PrintPageSize = 'A4' | 'receipt' | 'default';

// 80mm thermal roll; page height follows the content so it stays on one page
// Windows POS80 drivers use a 72mm paper (the printable width of the 80mm roll)
const RECEIPT_WIDTH_MM = process.platform === 'win32' ? 72 : 80;
const RECEIPT_SIDE_PADDING_MM = process.platform === 'win32' ? 2 : 5;
const RECEIPT_WIDTH_PX = Math.round((RECEIPT_WIDTH_MM / 25.4) * 96);
const MICRONS_PER_PX = 25400 / 96;

/** Page size in microns that holds the whole receipt on a single page. */
async function receiptPageSize(win: BrowserWindow) {
  const px: number = await win.webContents.executeJavaScript(
    'document.body.getBoundingClientRect().height',
  );
  // 10mm of slack; the printer driver accepts 30mm to 3276mm
  const height = Math.ceil(px * MICRONS_PER_PX) + 10000;
  return {
    width: RECEIPT_WIDTH_MM * 1000,
    // on Windows a page wider than tall would be auto-rotated by the PDF printer
    height: Math.min(
      Math.max(height, process.platform === 'win32' ? 90000 : 30000),
      3276000,
    ),
  };
}

// Thermal overrides: fit the 72mm printable width, with large solid black text
const RECEIPT_CSS = `
    body { box-sizing: border-box; max-width: none; padding: 0 ${RECEIPT_SIDE_PADDING_MM}mm; font-size: 14px; font-weight: bold; }
    /* thermal drivers drop trailing blank paper, so a dot ends the bottom space */
    body::after { content: '.'; display: block; margin-top: 8mm; text-align: center; font-size: 10px; line-height: 1; }
    * { color: #000 !important; }
    h1 { font-size: 18px; }
    .sub, .footer, th { font-size: 12px; }
    td { overflow-wrap: anywhere; }
    th:first-child, td:first-child { width: 100%; }
    .totals td:first-child { width: auto; }
    th, td { padding-inline: 2px; }
    table:not(.totals) td, td small { font-size: 10px; }
    td:not(:first-child) { white-space: nowrap; overflow-wrap: normal; }
    .grand, .grand td { font-size: 17px; }
    .credit { font-size: 10px; }
`;

function printHtml(
  html: string,
  pageSize: PrintPageSize = 'receipt',
): Promise<void> {
  // Silent printing with a custom page size fails on Windows; print a PDF instead
  if (process.platform === 'win32' && pageSize === 'receipt') {
    return printReceiptPdf(html);
  }
  return new Promise((resolve, reject) => {
    const win = new BrowserWindow({
      show: false,
      ...(pageSize === 'receipt'
        ? { width: RECEIPT_WIDTH_PX, useContentSize: true }
        : {}),
      webPreferences: { nodeIntegration: false, contextIsolation: true },
    });
    win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    win.webContents.once('did-finish-load', async () => {
      let receiptSize: { width: number; height: number } | undefined;
      try {
        if (pageSize === 'receipt') receiptSize = await receiptPageSize(win);
      } catch (measureErr) {
        win.close();
        reject(measureErr);
        return;
      }
      win.webContents.print(
        {
          // receipts go straight to the default printer, without a dialog
          silent: pageSize === 'receipt',
          printBackground: true,
          ...(pageSize === 'A4' ? { pageSize: 'A4' as const } : {}),
          ...(receiptSize
            ? {
                pageSize: receiptSize,
                margins: { marginType: 'none' as const },
              }
            : {}),
        },
        async (success, err) => {
          if (success) {
            win.close();
            resolve();
            return;
          }
          // Fall back to PDF save when no printer is available
          try {
            const pdf = await win.webContents.printToPDF({
              printBackground: true,
              ...(pageSize === 'A4' ? { pageSize: 'A4' as const } : {}),
              ...(receiptSize
                ? {
                    // printToPDF takes inches
                    pageSize: {
                      width: receiptSize.width / 25400,
                      height: receiptSize.height / 25400,
                    },
                    margins: { top: 0, bottom: 0, left: 0, right: 0 },
                  }
                : {}),
            });
            win.close();
            const { filePath, canceled } = await dialog.showSaveDialog({
              title: 'Save as PDF',
              defaultPath: `report-${Date.now()}.pdf`,
              filters: [{ name: 'PDF', extensions: ['pdf'] }],
            });
            if (!canceled && filePath) {
              fs.writeFileSync(filePath, pdf);
              shell.openPath(filePath);
            }
            resolve();
          } catch (pdfErr) {
            win.close();
            reject(pdfErr ?? new Error(err));
          }
        },
      );
    });
  });
}

async function printReceiptPdf(html: string): Promise<void> {
  const file = path.join(app.getPath('temp'), `receipt-${Date.now()}.pdf`);
  await savePdf(html, 'receipt', file);
  try {
    // loaded here because the package is only needed (and works) on Windows
    const { print } = require('pdf-to-printer');
    await print(file, { scale: 'noscale' });
  } catch {
    // Fall back to PDF save when no printer is available
    const { filePath, canceled } = await dialog.showSaveDialog({
      title: 'Save as PDF',
      defaultPath: `receipt-${Date.now()}.pdf`,
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    });
    if (!canceled && filePath) {
      fs.copyFileSync(file, filePath);
      shell.openPath(filePath);
    }
  } finally {
    fs.rmSync(file, { force: true });
  }
}

async function savePdf(
  html: string,
  format: 'a4' | 'receipt',
  filePath: string,
): Promise<void> {
  const win = new BrowserWindow({
    show: false,
    ...(format === 'receipt'
      ? { width: RECEIPT_WIDTH_PX, useContentSize: true }
      : {}),
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });
  try {
    await win.loadURL(
      `data:text/html;charset=utf-8,${encodeURIComponent(html)}`,
    );
    const size = format === 'receipt' ? await receiptPageSize(win) : null;
    const pdf = await win.webContents.printToPDF(
      size
        ? {
            printBackground: true,
            // printToPDF takes inches
            pageSize: {
              width: size.width / 25400,
              height: size.height / 25400,
            },
            margins: { top: 0, bottom: 0, left: 0, right: 0 },
          }
        : { printBackground: true, pageSize: 'A4', preferCSSPageSize: true },
    );
    fs.writeFileSync(filePath, pdf);
  } finally {
    win.close();
  }
}

function formatAmount(n: number): string {
  return n.toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatCurrency(n: number): string {
  return `Rs ${formatAmount(n)}`;
}

function billHtml(
  bill: IBill,
  settings: Record<string, string>,
  logoDataUri: string | null,
): string {
  const showBusiness = settings.receipt_show_business !== '0';
  const footer = settings.receipt_footer ?? '';
  const businessName = settings.business_name ?? '';
  const address = settings.business_address ?? '';
  const phone = settings.business_phone ?? '';

  const itemRows = (bill.items ?? [])
    .map(
      (i) => `<tr>
        <td colspan="4" style="padding-bottom:0">${esc(i.name)}${i.unit ? ` <small>(${esc(i.unit)})</small>` : ''}</td>
      </tr>
      <tr>
        <td></td>
        <td style="text-align:center">${i.quantity}</td>
        <td style="text-align:right">${formatAmount(i.price)}</td>
        <td style="text-align:right">${formatAmount(i.total)}</td>
      </tr>`,
    )
    .join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8">
  <style>
    body { font-family: 'Courier New', monospace; font-size: 12px; margin: 0; padding: 12px; max-width: 300px; }
    .logo { text-align: center; margin-bottom: 8px; }
    .logo img { max-height: 64px; max-width: 200px; object-fit: contain; }
    h1 { font-size: 15px; text-align: center; margin: 0 0 2px; }
    .sub { font-size: 11px; text-align: center; color: #555; margin: 0 0 8px; }
    hr { border: none; border-top: 1px dashed #999; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; }
    th { font-size: 11px; text-align: left; padding: 2px 0; border-bottom: 1px solid #ccc; }
    th:not(:first-child) { text-align: right; }
    td { padding: 3px 0; vertical-align: top; }
    td small { color: #777; }
    .totals td { padding: 2px 0; }
    .totals .label { font-weight: bold; }
    .grand { font-size: 14px; font-weight: bold; }
    .footer { text-align: center; font-size: 11px; color: #555; margin-top: 8px; }
    .credit { text-align: center; font-size: 9px; color: #888; margin-top: 10px; }
    ${RECEIPT_CSS}
  </style>
  </head><body>
  ${logoDataUri ? `<div class="logo"><img src="${logoDataUri}" /></div>` : ''}
  ${showBusiness && businessName ? `<h1>${esc(businessName)}</h1>` : '<h1>Receipt</h1>'}
  ${showBusiness && address ? `<p class="sub">${esc(address)}</p>` : ''}
  ${showBusiness && phone ? `<p class="sub">${esc(phone)}</p>` : ''}
  <hr/>
  <p class="sub">Bill: ${esc(bill.bill_number)} &nbsp;|&nbsp; ${new Date(bill.created_at).toLocaleString()}</p>
  ${bill.customer_name ? `<p class="sub">Customer: ${esc(bill.customer_name)}</p>` : ''}
  ${bill.customer_phone ? `<p class="sub">Phone: ${esc(bill.customer_phone)}</p>` : ''}
  <hr/>
  <table>
    <thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Total</th></tr></thead>
    <tbody>${itemRows}</tbody>
  </table>
  <hr/>
  <table class="totals">
    <tr><td class="label">Subtotal</td><td style="text-align:right">${formatCurrency(bill.subtotal)}</td></tr>
    ${bill.discount ? `<tr><td class="label">Discount</td><td style="text-align:right">-${formatCurrency(bill.discount)}</td></tr>` : ''}
    <tr class="grand"><td>TOTAL</td><td style="text-align:right">${formatCurrency(bill.total)}</td></tr>
  </table>
  ${footer ? `<hr/><p class="footer">${phoneOnNewLine(esc(footer))}</p>` : ''}
  <p class="credit">${phoneOnNewLine(DEVELOPER_CREDIT)}</p>
  </body></html>`;
}

export type ReportPrintFormat = 'a4' | 'receipt';

const ALL_SECTIONS: TReportSections = {
  summary: true,
  byDay: true,
  byHour: true,
  items: true,
};

function formatHour(hour: number): string {
  return `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;
}

// longest item list a report may carry
const MAX_REPORT_ITEMS = 300;

function itemsLimitOf(limit?: number): number {
  return Math.min(limit || MAX_REPORT_ITEMS, MAX_REPORT_ITEMS);
}

function itemsHeading(limit?: number): string {
  return limit ? `Top ${limit} Items` : 'Items Sold';
}

function reportRows(data: IReportSummary, itemsLimit?: number) {
  const itemRows = data.allItems
    .slice(0, itemsLimitOf(itemsLimit))
    .map(
      (i) =>
        `<tr><td>${esc(i.name)}</td><td class="c">${Number(i.qty.toFixed(2))}</td><td class="r">${formatCurrency(i.amount)}</td></tr>`,
    )
    .join('');
  const dayRows = data.paymentsByDay
    .map(
      (d) =>
        `<tr><td>${esc(d.day)}</td><td class="c">${d.bills}</td><td class="r">${formatCurrency(d.amount)}</td></tr>`,
    )
    .join('');
  const hourRows = data.salesByHour
    .map(
      (h) =>
        `<tr><td>${formatHour(h.hour)}</td><td class="c">${h.bills}</td><td class="r">${formatCurrency(h.amount)}</td></tr>`,
    )
    .join('');
  const empty = '<tr><td colspan="3" class="c muted">No data</td></tr>';
  return {
    itemRows: itemRows || empty,
    dayRows: dayRows || empty,
    hourRows: hourRows || empty,
  };
}

function reportA4Html(
  data: IReportSummary,
  settings: Record<string, string>,
  logoDataUri: string | null,
  sections: TReportSections,
): string {
  const businessName = settings.business_name || 'Sales Report';
  const address = settings.business_address ?? '';
  const phone = settings.business_phone ?? '';
  const { itemRows, dayRows, hourRows } = reportRows(data, sections.itemsLimit);

  return `<!DOCTYPE html><html><head><meta charset="utf-8">
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, sans-serif; font-size: 12px; color: #222; margin: 0; }
    .page { min-height: calc(297mm - 28mm - 4mm); display: flex; flex-direction: column; }
    .content { flex: 1; }
    header { display: flex; align-items: center; gap: 14px; border-bottom: 2px solid #222; padding-bottom: 10px; margin-bottom: 14px; }
    header img { max-height: 56px; max-width: 160px; object-fit: contain; }
    h1 { font-size: 20px; margin: 0 0 2px; }
    .sub { font-size: 12px; color: #666; margin: 0; }
    .period { margin: 0 0 14px; font-size: 13px; }
    .stats { display: flex; gap: 12px; margin-bottom: 18px; }
    .stat { flex: 1; border: 1px solid #ddd; border-radius: 6px; padding: 10px 12px; }
    .stat .val { font-size: 18px; font-weight: bold; }
    .stat .lbl { font-size: 11px; color: #666; margin-top: 2px; }
    h2 { font-size: 13px; margin: 0 0 6px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
    th { font-size: 11px; background: #f3f3f3; padding: 6px 8px; text-align: left; border: 1px solid #ddd; }
    td { padding: 5px 8px; border: 1px solid #e5e5e5; }
    tr { page-break-inside: avoid; }
    .c { text-align: center; } .r { text-align: right; } .muted { color: #999; }
    .credit { text-align: center; font-size: 10px; color: #888; border-top: 1px solid #ddd; padding-top: 8px; margin-top: 12px; }
  </style>
  </head><body><div class="page"><div class="content">
  <header>
    ${logoDataUri ? `<img src="${logoDataUri}" />` : ''}
    <div>
      <h1>${esc(businessName)}</h1>
      ${address ? `<p class="sub">${esc(address)}</p>` : ''}
      ${phone ? `<p class="sub">${esc(phone)}</p>` : ''}
    </div>
  </header>
  <p class="period"><strong>Sales Report</strong> &nbsp;|&nbsp; ${esc(data.from)} to ${esc(data.to)}</p>
  ${
    sections.summary
      ? `<div class="stats">
    <div class="stat"><div class="val">${data.totals.bills_count}</div><div class="lbl">Total Bills</div></div>
    <div class="stat"><div class="val">${formatCurrency(data.totals.subtotal)}</div><div class="lbl">Subtotal</div></div>
    <div class="stat"><div class="val">${formatCurrency(data.totals.discount)}</div><div class="lbl">Total Discount</div></div>
    <div class="stat"><div class="val">${formatCurrency(data.totals.revenue)}</div><div class="lbl">Total Revenue</div></div>
  </div>`
      : ''
  }
  ${
    sections.byDay
      ? `<h2>Sales by Day</h2>
  <table><thead><tr><th>Day</th><th class="c">Bills</th><th class="r">Amount</th></tr></thead><tbody>${dayRows}</tbody></table>`
      : ''
  }
  ${
    sections.byHour
      ? `<h2>Sales by Hour</h2>
  <table><thead><tr><th>Hour</th><th class="c">Bills</th><th class="r">Amount</th></tr></thead><tbody>${hourRows}</tbody></table>`
      : ''
  }
  ${
    sections.items
      ? `<h2>${itemsHeading(sections.itemsLimit)}</h2>
  <table><thead><tr><th>Item</th><th class="c">Qty</th><th class="r">Amount</th></tr></thead><tbody>${itemRows}</tbody></table>`
      : ''
  }
  </div>
  <p class="credit">${DEVELOPER_CREDIT}</p>
  </div></body></html>`;
}

function reportReceiptHtml(
  data: IReportSummary,
  settings: Record<string, string>,
  logoDataUri: string | null,
  sections: TReportSections,
): string {
  const businessName = settings.business_name || 'Sales Report';
  const { dayRows, hourRows } = reportRows(data, sections.itemsLimit);
  // name on its own line, qty and amount below it, like the bill receipt
  const itemRows =
    data.allItems
      .slice(0, itemsLimitOf(sections.itemsLimit))
      .map(
        (i) => `<tr>
          <td colspan="3" style="padding-bottom:0">${esc(i.name)}</td>
        </tr>
        <tr>
          <td></td>
          <td class="c">${Number(i.qty.toFixed(2))}</td>
          <td class="r">${formatCurrency(i.amount)}</td>
        </tr>`,
      )
      .join('') || '<tr><td colspan="3" class="c muted">No data</td></tr>';

  return `<!DOCTYPE html><html><head><meta charset="utf-8">
  <style>
    body { font-family: 'Courier New', monospace; font-size: 12px; margin: 0; padding: 12px; max-width: 300px; }
    .logo { text-align: center; margin-bottom: 8px; }
    .logo img { max-height: 64px; max-width: 200px; object-fit: contain; }
    h1 { font-size: 15px; text-align: center; margin: 0 0 2px; }
    h2 { font-size: 12px; margin: 6px 0 4px; }
    .sub { font-size: 11px; text-align: center; color: #555; margin: 0 0 4px; }
    hr { border: none; border-top: 1px dashed #999; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; }
    th { font-size: 11px; text-align: left; padding: 2px 0; border-bottom: 1px solid #ccc; }
    td { padding: 2px 0; vertical-align: top; }
    .c { text-align: center; } .r { text-align: right; } .muted { color: #999; }
    .totals td { padding: 2px 0; }
    .grand td { font-size: 14px; font-weight: bold; }
    .credit { text-align: center; font-size: 9px; color: #888; margin-top: 10px; }
    ${RECEIPT_CSS}
  </style>
  </head><body>
  ${logoDataUri ? `<div class="logo"><img src="${logoDataUri}" /></div>` : ''}
  <h1>${esc(businessName)}</h1>
  <p class="sub">Sales Report</p>
  <p class="sub">${esc(data.from)} to ${esc(data.to)}</p>
  <hr/>
  ${
    sections.summary
      ? `<table class="totals">
    <tr><td>Total Bills</td><td class="r">${data.totals.bills_count}</td></tr>
    <tr><td>Subtotal</td><td class="r">${formatCurrency(data.totals.subtotal)}</td></tr>
    <tr><td>Discount</td><td class="r">-${formatCurrency(data.totals.discount)}</td></tr>
    <tr class="grand"><td>REVENUE</td><td class="r">${formatCurrency(data.totals.revenue)}</td></tr>
  </table>
  <hr/>`
      : ''
  }
  ${
    sections.byDay
      ? `<h2>Sales by Day</h2>
  <table><thead><tr><th>Day</th><th class="c">Bills</th><th class="r">Amount</th></tr></thead><tbody>${dayRows}</tbody></table>
  <hr/>`
      : ''
  }
  ${
    sections.byHour
      ? `<h2>Sales by Hour</h2>
  <table><thead><tr><th>Hour</th><th class="c">Bills</th><th class="r">Amount</th></tr></thead><tbody>${hourRows}</tbody></table>
  <hr/>`
      : ''
  }
  ${
    sections.items
      ? `<h2>${itemsHeading(sections.itemsLimit)}</h2>
  <table><thead><tr><th>Item</th><th class="c">Qty</th><th class="r">Amount</th></tr></thead><tbody>${itemRows}</tbody></table>
  <hr/>`
      : ''
  }
  <p class="credit">${phoneOnNewLine(DEVELOPER_CREDIT)}</p>
  </body></html>`;
}

async function barcodeHtml(items: IBarcodePrintItemInput[]): Promise<string> {
  const CHUNK = 40;
  const allLabels: string[] = [];

  for (let i = 0; i < items.length; i += CHUNK) {
    const chunk = items.slice(i, i + CHUNK);
    const chunkLabels = await Promise.all(
      chunk.map(async (item) => {
        let imgTag = '';
        try {
          const png = await bwipjs.toBuffer({
            bcid: 'code128',
            text: item.barcode,
            scale: 2,
            height: 10,
            includetext: true,
            textxalign: 'center',
            textsize: 8,
          });
          imgTag = `<img src="data:image/png;base64,${png.toString('base64')}" style="max-width:100%;height:auto;" />`;
        } catch {
          imgTag = `<div class="barcode-text">${esc(item.barcode)}</div>`;
        }
        const label = `
          <div class="label">
            <div class="name">${esc(item.name)}</div>
            ${imgTag}
            ${item.price != null ? `<div class="price">Rs ${esc(item.price)}${item.unit ? ` / ${esc(item.unit)}` : ''}</div>` : ''}
          </div>`;
        return Array(item.copies ?? 1)
          .fill(label)
          .join('');
      }),
    );
    allLabels.push(...chunkLabels);
    // yield between chunks so the event loop stays alive
    await new Promise<void>((r) => setImmediate(r));
  }

  return `<!DOCTYPE html><html><head><meta charset="utf-8">
  <style>
    body { margin: 0; padding: 8px; }
    .label { display: inline-block; border: 1px solid #ccc; border-radius: 3px; padding: 6px 8px;
             margin: 4px; width: 200px; text-align: center; vertical-align: top; font-family: sans-serif; page-break-inside: avoid; }
    .name { font-size: 11px; font-weight: bold; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; margin-bottom: 4px; }
    .barcode-text { font-size: 10px; font-family: monospace; letter-spacing: 2px; margin: 4px 0; }
    .price { font-size: 13px; font-weight: bold; margin-top: 4px; }
  </style>
  </head><body>${allLabels.join('')}</body></html>`;
}

export function registerPrintHandlers(mainWindow: BrowserWindow): void {
  ipcMain.handle('print:bill', async (_, billId: number) => {
    const db = getDb();
    const bill = db.prepare('SELECT * FROM bills WHERE id = ?').get(billId) as
      | IBill
      | undefined;
    if (!bill) throw new Error('Bill not found');
    const items = db
      .prepare('SELECT * FROM bill_items WHERE bill_id = ? ORDER BY id')
      .all(billId) as IBillItem[];
    const settings = getSettings();
    await printHtml(billHtml({ ...bill, items }, settings, getLogoDataUri()));
    return { ok: true };
  });

  ipcMain.handle(
    'print:product-barcodes',
    async (_, items: IBarcodePrintItemInput[]) => {
      await printHtml(await barcodeHtml(items), 'default');
      return { ok: true };
    },
  );

  const reportHtml = (
    data: IReportSummary,
    format: ReportPrintFormat,
    sections: TReportSections,
  ) =>
    (format === 'receipt' ? reportReceiptHtml : reportA4Html)(
      data,
      getSettings(),
      getLogoDataUri(),
      sections,
    );

  ipcMain.handle(
    'print:report',
    async (
      _,
      data: IReportSummary,
      format: ReportPrintFormat = 'a4',
      sections: TReportSections = ALL_SECTIONS,
    ) => {
      await printHtml(
        reportHtml(data, format, sections),
        format === 'receipt' ? 'receipt' : 'A4',
      );
      return { ok: true };
    },
  );

  ipcMain.handle(
    'print:report-pdf',
    async (
      _,
      data: IReportSummary,
      format: ReportPrintFormat = 'a4',
      sections: TReportSections = ALL_SECTIONS,
    ) => {
      const { filePath, canceled } = await dialog.showSaveDialog(mainWindow, {
        title: 'Save as PDF',
        defaultPath: `sales-report-${data.from}-to-${data.to}.pdf`,
        filters: [{ name: 'PDF', extensions: ['pdf'] }],
      });
      if (canceled || !filePath) return { ok: true, saved: false };
      await savePdf(reportHtml(data, format, sections), format, filePath);
      shell.openPath(filePath);
      return { ok: true, saved: true };
    },
  );
}
