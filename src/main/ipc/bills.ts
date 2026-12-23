import { ipcMain } from 'electron';
import { getDb } from '../db/database';

function nextBillNumber(): string {
  const row = getDb()
    .prepare('SELECT bill_number FROM bills ORDER BY id DESC LIMIT 1')
    .get() as { bill_number: string } | undefined;
  if (!row) return 'BILL-0001';
  const n = parseInt(row.bill_number.replace('BILL-', ''), 10) + 1;
  return `BILL-${String(n).padStart(4, '0')}`;
}

export function registerBillHandlers(): void {
  ipcMain.handle(
    'db:bills:list',
    (
      _,
      opts: {
        page?: number;
        pageSize?: number;
        search?: string;
        deleted?: boolean;
      } = {},
    ) => {
      const db = getDb();
      const { page = 0, pageSize = 20, search, deleted = false } = opts;
      const offset = page * pageSize;
      const conditions = [`b.deleted_at IS ${deleted ? 'NOT NULL' : 'NULL'}`];
      const params: string[] = [];
      const term = search?.trim();
      if (term) {
        const like = `%${term.replace(/[\\%_]/g, '\\$&')}%`;
        conditions.push(
          `(b.bill_number LIKE ? ESCAPE '\\'
            OR b.customer_name LIKE ? ESCAPE '\\'
            OR b.customer_phone LIKE ? ESCAPE '\\'
            OR EXISTS (SELECT 1 FROM bill_items s
                       WHERE s.bill_id = b.id AND s.name LIKE ? ESCAPE '\\'))`,
        );
        params.push(like, like, like, like);
      }
      const where = conditions.join(' AND ');
      const bills = db
        .prepare(
          `SELECT b.*, COUNT(bi.id) as item_count
           FROM bills b
           LEFT JOIN bill_items bi ON bi.bill_id = b.id
           WHERE ${where}
           GROUP BY b.id
           ORDER BY ${deleted ? 'b.deleted_at' : 'b.created_at'} DESC
           LIMIT ? OFFSET ?`,
        )
        .all(...params, pageSize, offset);
      const { count } = db
        .prepare(`SELECT COUNT(*) as count FROM bills b WHERE ${where}`)
        .get(...params) as { count: number };
      return { bills, total: count };
    },
  );

  ipcMain.handle('db:bills:get', (_, id: number) => {
    const db = getDb();
    const bill = db.prepare('SELECT * FROM bills WHERE id = ?').get(id);
    if (!bill) return null;
    const items = db
      .prepare('SELECT * FROM bill_items WHERE bill_id = ? ORDER BY id')
      .all(id);
    return { ...bill, items };
  });

  ipcMain.handle(
    'db:bills:create',
    (
      _,
      data: {
        customer_name?: string;
        customer_phone?: string;
        items: Array<{
          product_id?: number;
          name: string;
          unit?: string;
          price: number;
          quantity: number;
        }>;
        discount?: number;
        notes?: string;
      },
    ) => {
      const db = getDb();
      const billNumber = nextBillNumber();
      const subtotal = data.items.reduce((s, i) => s + i.price * i.quantity, 0);
      const discount = data.discount ?? 0;
      const total = Math.max(0, subtotal - discount);

      return db.transaction(() => {
        const { lastInsertRowid: billId } = db
          .prepare(
            `INSERT INTO bills (bill_number, customer_name, customer_phone, subtotal, discount, total, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            billNumber,
            data.customer_name ?? null,
            data.customer_phone ?? null,
            subtotal,
            discount,
            total,
            data.notes ?? null,
          );

        const ins = db.prepare(
          `INSERT INTO bill_items (bill_id, product_id, name, unit, price, quantity, total)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        );
        for (const item of data.items) {
          ins.run(
            billId,
            item.product_id ?? null,
            item.name,
            item.unit ?? null,
            item.price,
            item.quantity,
            item.price * item.quantity,
          );
        }
        db.prepare('DELETE FROM current_cart').run();
        return db.prepare('SELECT * FROM bills WHERE id = ?').get(billId);
      })();
    },
  );

  ipcMain.handle('db:bills:today-stats', () =>
    getDb()
      .prepare(
        `SELECT COUNT(*) as count, COALESCE(SUM(total), 0) as revenue
         FROM bills
         WHERE date(created_at) = date('now','localtime')
           AND deleted_at IS NULL`,
      )
      .get(),
  );

  // Bills are never removed, only marked as deleted
  ipcMain.handle('db:bills:delete', (_, id: number) => {
    getDb()
      .prepare(
        `UPDATE bills SET deleted_at = datetime('now','localtime')
         WHERE id = ? AND deleted_at IS NULL`,
      )
      .run(id);
    return { ok: true };
  });
}
