export interface ApiResponse<T = unknown> {
  code: number;
  msg: string;
  data: T | null;
}

export function success<T>(data: T, msg: string = 'ok'): ApiResponse<T> {
  return { code: 200, msg, data };
}

export function error(code: number, msg: string): ApiResponse<null> {
  return { code, msg, data: null };
}