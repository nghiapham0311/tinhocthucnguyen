import { useEffect, useState } from 'react';
import { adminApi, errText } from './adminApi.js';

// Danh sách khóa học (ít thay đổi) — dùng cho bộ lọc và bảng cấp khóa học.
export function useCourses() {
  const [state, setState] = useState({ courses: null, error: '' });
  useEffect(() => {
    let alive = true;
    adminApi('/courses')
      .then((courses) => alive && setState({ courses: Array.isArray(courses) ? courses : [], error: '' }))
      .catch((err) => alive && setState({ courses: [], error: err.status === 401 ? '' : errText(err) }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
