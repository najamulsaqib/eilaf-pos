const { db } = window.electron;

export const productsApi = {
  list: () => db.products.list() as Promise<IProduct[]>,

  catalog: (opts?: {
    page?: number;
    pageSize?: number;
    search?: string;
    category?: string;
    orderBy?: 'default' | 'top_selling';
  }) =>
    db.products.catalog(opts) as Promise<{
      products: IProduct[];
      total: number;
      allCategories: string[];
    }>,

  create: (data: ICreateProductData) =>
    db.products.create(data) as Promise<IProduct>,

  update: (id: number, data: IUpdateProductData) =>
    db.products.update(id, data) as Promise<IProduct>,

  delete: (id: number) => db.products.delete(id),

  barcodeBulk: (opts?: { search?: string; category?: string }) =>
    window.electron.products.barcodeBulk(opts) as Promise<IBarcodeBulkItem[]>,
};

export const cartApi = {
  get: () => db.cart.get() as Promise<ICartState | null>,

  save: (data: ICartState) => db.cart.save(data) as Promise<{ ok: boolean }>,
};

export const billsApi = {
  list: (opts?: {
    page?: number;
    pageSize?: number;
    search?: string;
    deleted?: boolean;
  }) => db.bills.list(opts) as Promise<{ bills: IBill[]; total: number }>,

  get: (id: number) => db.bills.get(id) as Promise<IBill | null>,

  create: (data: ICreateBillData) => db.bills.create(data) as Promise<IBill>,

  todayStats: () => db.bills.todayStats() as Promise<ITodayStats>,

  delete: (id: number) => db.bills.delete(id) as Promise<{ ok: boolean }>,
};

export const printApi = {
  bill: (billId: number) =>
    window.electron.print.bill(billId) as Promise<{ ok: boolean }>,
  productBarcodes: (items: IBarcodePrintItemInput[]) =>
    window.electron.print.productBarcodes(items) as Promise<{
      ok: boolean;
      count: number;
    }>,
  report: (
    data: IReportSummary,
    format: 'a4' | 'receipt',
    sections?: TReportSections,
  ) =>
    window.electron.print.report(data, format, sections) as Promise<{
      ok: boolean;
    }>,
  reportPdf: (
    data: IReportSummary,
    format: 'a4' | 'receipt',
    sections?: TReportSections,
  ) =>
    window.electron.print.reportPdf(data, format, sections) as Promise<{
      ok: boolean;
      saved: boolean;
    }>,
};

export const reportsApi = {
  summary: (input?: IReportSummaryInput) =>
    window.electron.reports.summary(input) as Promise<IReportSummary>,
};

export const backupApi = {
  export: () => window.electron.backup.export() as Promise<{ ok: boolean }>,
  selectFile: () =>
    window.electron.backup.selectFile() as Promise<{ filePath: string | null }>,
  import: (filePath: string) =>
    window.electron.backup.import(filePath) as Promise<{
      ok: boolean;
      error?: string;
    }>,
};

export const updaterApi = {
  getVersion: () => window.electron.updater.getVersion() as Promise<string>,
  getChannel: () =>
    window.electron.updater.getChannel() as Promise<'latest' | 'beta'>,
  setChannel: (channel: 'latest' | 'beta') =>
    window.electron.updater.setChannel(channel) as Promise<{ ok: boolean }>,
  checkForUpdates: () =>
    window.electron.updater.checkForUpdates() as Promise<{
      updateAvailable: boolean;
      version?: string;
      error?: string;
    }>,
};

export const settingsApi = {
  getAll: () =>
    window.electron.settings.getAll() as Promise<Partial<ISettings>>,
  set: (updates: Partial<ISettings>) =>
    window.electron.settings.set(updates as Record<string, string>) as Promise<{
      ok: boolean;
    }>,
};

export const logoApi = {
  get: () => window.electron.logo.get(),
  set: (dataUri: string) =>
    window.electron.logo.set(dataUri) as Promise<{ ok: boolean }>,
  delete: () => window.electron.logo.delete() as Promise<{ ok: boolean }>,
};

export type PinResult =
  | { ok: true }
  | {
      ok: false;
      reason: 'invalid' | 'format' | 'locked';
      retryAfterMs?: number;
    };

export const activationApi = {
  status: () => window.electron.activation.status(),
  activate: (code: string) =>
    window.electron.activation.activate(code) as Promise<PinResult>,
};

export const authApi = {
  status: () => window.electron.auth.status(),
  verifyPin: (pin: string) =>
    window.electron.auth.verifyPin(pin) as Promise<PinResult>,
  setPin: (currentPin: string | null, newPin: string) =>
    window.electron.auth.setPin(currentPin, newPin) as Promise<PinResult>,
  removePin: (currentPin: string) =>
    window.electron.auth.removePin(currentPin) as Promise<PinResult>,
  resetInfo: () => window.electron.auth.resetInfo(),
  resetWithCode: (code: string) =>
    window.electron.auth.resetWithCode(code) as Promise<PinResult>,
};
