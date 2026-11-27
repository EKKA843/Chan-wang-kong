import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';

/** fetch ไปที่ /api พร้อมแนบ Clerk session token ให้อัตโนมัติ */
export function useApi() {
  const { getToken, isSignedIn } = useAuth();

  return useCallback(
    async (path, { method = 'GET', body, form, raw } = {}) => {
      // ไม่ต้องรอ Clerk โหลดเสร็จสำหรับหน้าสาธารณะ
      const token = isSignedIn ? await getToken() : null;
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      let payload;
      if (form) payload = form;
      else if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
        payload = JSON.stringify(body);
      }

      const res = await fetch(`/api${path}`, { method, headers, body: payload });
      if (raw && res.ok) return res;
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const err = new Error(data?.error || 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ');
        err.data = data; // เช่น { code: 'PENDING_ORDER', orderId }
        throw err;
      }
      return data;
    },
    [getToken, isSignedIn],
  );
}

/** โหลดข้อมูลจาก GET endpoint — คืน { data, error, loading, reload, setData } */
export function useFetch(path) {
  const api = useApi();
  const [state, setState] = useState({ data: null, error: null, loading: true });

  const load = useCallback(async () => {
    if (!path) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await api(path);
      setState({ data, error: null, loading: false });
    } catch (error) {
      setState({ data: null, error, loading: false });
    }
  }, [api, path]);

  useEffect(() => {
    load();
  }, [load]);

  // รับได้ทั้งค่าใหม่ หรือฟังก์ชัน (prev) => next แบบ setState
  const setData = useCallback(
    (next) => setState((s) => ({ ...s, data: typeof next === 'function' ? next(s.data) : next })),
    [],
  );
  return { ...state, reload: load, setData };
}
