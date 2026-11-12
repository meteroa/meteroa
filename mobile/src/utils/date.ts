/**
 * 本地日期工具。
 *
 * 背景：此前多处用 `new Date().toISOString().slice(0, 10)` 取"今天"，
 * toISOString 是 UTC 时间，东八区 0:00-8:00 会得到"昨天"的日期。
 * 统一改用本函数按本地时区格式化 YYYY-MM-DD。
 */
export function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
