import { useState, useEffect, useCallback } from 'react';
import { billsApi } from '@services/db';

export function useBills(initialPageSize = 15) {
  const [bills, setBills] = useState<IBill[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deleted, setDeleted] = useState(false);
  const [stats, setStats] = useState<ITodayStats>({ count: 0, revenue: 0 });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [data, todayStats] = await Promise.all([
        billsApi.list({ page, pageSize, search, deleted }),
        billsApi.todayStats(),
      ]);
      setBills(data.bills);
      setTotal(data.total);
      setStats(todayStats);
      // The last row of the last page was deleted
      if (page > 0 && data.bills.length === 0) setPage(page - 1);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, deleted]);

  useEffect(() => {
    load();
  }, [load]);

  const handlePageSizeChange = useCallback((newSize: number) => {
    setPageSize(newSize);
    setPage(0);
  }, []);

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
    setPage(0);
  }, []);

  const handleDeletedChange = useCallback((value: boolean) => {
    setDeleted(value);
    setPage(0);
  }, []);

  return {
    search,
    setSearch: handleSearchChange,
    deleted,
    setDeleted: handleDeletedChange,
    bills,
    total,
    page,
    setPage,
    pageSize,
    setPageSize: handlePageSizeChange,
    loading,
    stats,
    reload: load,
  };
}
