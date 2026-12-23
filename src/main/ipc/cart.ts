import { ipcMain } from 'electron';
import { getDb } from '../db/database';

export function registerCartHandlers(): void {
  ipcMain.handle('db:cart:get', () => {
    const row = getDb()
      .prepare('SELECT data FROM current_cart WHERE id = 1')
      .get() as { data: string } | undefined;
    return row ? JSON.parse(row.data) : null;
  });

  ipcMain.handle('db:cart:save', (_, data: unknown) => {
    getDb()
      .prepare(
        `INSERT INTO current_cart (id, data) VALUES (1, ?)
         ON CONFLICT(id) DO UPDATE SET data = excluded.data`,
      )
      .run(JSON.stringify(data));
    return { ok: true };
  });
}
