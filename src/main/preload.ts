// Disable no-unused-vars, broken for spread args
/* eslint no-unused-vars: off */
import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';

export type Channels = 'ipc-example' | 'webview-navigate';

const electronHandler = {
  ipcRenderer: {
    sendMessage(channel: Channels, ...args: unknown[]) {
      ipcRenderer.send(channel, ...args);
    },
    on(channel: Channels, func: (...args: unknown[]) => void) {
      const subscription = (_event: IpcRendererEvent, ...args: unknown[]) =>
        func(...args);
      ipcRenderer.on(channel, subscription);
      return () => {
        ipcRenderer.removeListener(channel, subscription);
      };
    },
    once(channel: Channels, func: (...args: unknown[]) => void) {
      ipcRenderer.once(channel, (_event, ...args) => func(...args));
    },
  },
  updater: {
    getChannel: () => ipcRenderer.invoke('updater:getChannel'),
    setChannel: (channel: 'latest' | 'beta') =>
      ipcRenderer.invoke('updater:setChannel', channel),
    checkForUpdates: () => ipcRenderer.invoke('updater:checkForUpdates'),
    getVersion: () => ipcRenderer.invoke('updater:getVersion'),
  },
  activation: {
    status: (): Promise<{ activated: boolean; deviceCode: string | null }> =>
      ipcRenderer.invoke('activation:status'),
    activate: (code: string): Promise<unknown> =>
      ipcRenderer.invoke('activation:activate', code),
  },
  auth: {
    status: (): Promise<{ pinEnabled: boolean }> =>
      ipcRenderer.invoke('auth:status'),
    verifyPin: (pin: string): Promise<unknown> =>
      ipcRenderer.invoke('auth:verify-pin', pin),
    setPin: (currentPin: string | null, newPin: string): Promise<unknown> =>
      ipcRenderer.invoke('auth:set-pin', currentPin, newPin),
    removePin: (currentPin: string): Promise<unknown> =>
      ipcRenderer.invoke('auth:remove-pin', currentPin),
    resetInfo: (): Promise<{
      available: boolean;
      requestCode: string | null;
    }> => ipcRenderer.invoke('auth:reset-info'),
    resetWithCode: (code: string): Promise<unknown> =>
      ipcRenderer.invoke('auth:reset-with-code', code),
  },
  db: {
    products: {
      list: (): Promise<unknown> => ipcRenderer.invoke('db:products:list'),
      catalog: (opts?: unknown): Promise<unknown> =>
        ipcRenderer.invoke('db:products:catalog', opts),
      create: (data: unknown): Promise<unknown> =>
        ipcRenderer.invoke('db:products:create', data),
      update: (id: number, data: unknown): Promise<unknown> =>
        ipcRenderer.invoke('db:products:update', id, data),
      delete: (id: number): Promise<void> =>
        ipcRenderer.invoke('db:products:delete', id),
    },
    bills: {
      list: (opts?: unknown): Promise<unknown> =>
        ipcRenderer.invoke('db:bills:list', opts),
      get: (id: number): Promise<unknown> =>
        ipcRenderer.invoke('db:bills:get', id),
      create: (data: unknown): Promise<unknown> =>
        ipcRenderer.invoke('db:bills:create', data),
      todayStats: (): Promise<unknown> =>
        ipcRenderer.invoke('db:bills:today-stats'),
      delete: (id: number): Promise<unknown> =>
        ipcRenderer.invoke('db:bills:delete', id),
    },
    cart: {
      get: (): Promise<unknown> => ipcRenderer.invoke('db:cart:get'),
      save: (data: unknown): Promise<unknown> =>
        ipcRenderer.invoke('db:cart:save', data),
    },
  },
  print: {
    bill: (billId: number): Promise<unknown> =>
      ipcRenderer.invoke('print:bill', billId),
    productBarcodes: (items: unknown[]): Promise<unknown> =>
      ipcRenderer.invoke('print:product-barcodes', items),
    report: (
      data: unknown,
      format: 'a4' | 'receipt',
      sections?: unknown,
    ): Promise<unknown> =>
      ipcRenderer.invoke('print:report', data, format, sections),
    reportPdf: (
      data: unknown,
      format: 'a4' | 'receipt',
      sections?: unknown,
    ): Promise<unknown> =>
      ipcRenderer.invoke('print:report-pdf', data, format, sections),
  },
  reports: {
    summary: (input?: unknown): Promise<unknown> =>
      ipcRenderer.invoke('reports:summary', input),
  },
  products: {
    barcodeBulk: (opts?: {
      search?: string;
      category?: string;
    }): Promise<unknown> => ipcRenderer.invoke('products:barcode-bulk', opts),
  },
  settings: {
    getAll: (): Promise<unknown> => ipcRenderer.invoke('settings:get-all'),
    set: (updates: Record<string, string>): Promise<unknown> =>
      ipcRenderer.invoke('settings:set', updates),
  },
  backup: {
    export: (): Promise<unknown> => ipcRenderer.invoke('backup:export'),
    selectFile: (): Promise<unknown> => ipcRenderer.invoke('backup:selectFile'),
    import: (filePath: string): Promise<unknown> =>
      ipcRenderer.invoke('backup:import', filePath),
  },
  logo: {
    set: (dataUri: string): Promise<unknown> =>
      ipcRenderer.invoke('logo:set', dataUri),
    get: (): Promise<string | null> => ipcRenderer.invoke('logo:get'),
    delete: (): Promise<unknown> => ipcRenderer.invoke('logo:delete'),
  },
};

contextBridge.exposeInMainWorld('electron', electronHandler);

export type ElectronHandler = typeof electronHandler;
