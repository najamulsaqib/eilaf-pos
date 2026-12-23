import { ipcMain } from 'electron';
import { getDb } from '../db/database';

export function registerReportsHandlers(): void {
  ipcMain.handle(
    'reports:summary',
    (_, input: { from?: string; to?: string } = {}) => {
      const db = getDb();
      const now = new Date();
      const localDate = (d: Date) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      // Default range: last 7 days (including today)
      const weekAgo = new Date(now);
      weekAgo.setDate(now.getDate() - 6);
      const from = input?.from ?? localDate(weekAgo);
      const to = input?.to ?? localDate(now);

      const totals = db
        .prepare(
          `SELECT
            COUNT(*) as bills_count,
            COALESCE(SUM(subtotal), 0) as subtotal,
            COALESCE(SUM(discount), 0) as discount,
            COALESCE(SUM(total), 0) as revenue
          FROM bills
          WHERE date(created_at) BETWEEN ? AND ?
            AND deleted_at IS NULL`,
        )
        .get(from, to);

      const allItems = db
        .prepare(
          `SELECT
            bi.name,
            SUM(bi.quantity) as qty,
            SUM(bi.total) as amount
          FROM bill_items bi
          JOIN bills b ON b.id = bi.bill_id
          WHERE date(b.created_at) BETWEEN ? AND ?
            AND b.deleted_at IS NULL
          GROUP BY bi.name
          ORDER BY amount DESC`,
        )
        .all(from, to);
      const topItems = allItems.slice(0, 10);

      const paymentsByDay = db
        .prepare(
          `SELECT
            date(created_at) as day,
            COUNT(*) as bills,
            COALESCE(SUM(total), 0) as amount
          FROM bills
          WHERE date(created_at) BETWEEN ? AND ?
            AND deleted_at IS NULL
          GROUP BY day
          ORDER BY day ASC`,
        )
        .all(from, to);

      const salesByHour = db
        .prepare(
          `SELECT
            CAST(strftime('%H', created_at) AS INTEGER) as hour,
            COUNT(*) as bills,
            COALESCE(SUM(total), 0) as amount
          FROM bills
          WHERE date(created_at) BETWEEN ? AND ?
            AND deleted_at IS NULL
          GROUP BY hour
          ORDER BY hour ASC`,
        )
        .all(from, to);

      return {
        from,
        to,
        totals,
        topItems,
        paymentsByDay,
        salesByHour,
        allItems,
      };
    },
  );
}
