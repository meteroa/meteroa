import client from './client'

export function exportJSON(scope = 'all', yearMonth?: string) {
  const params: Record<string, string> = { format: 'json', scope }
  if (yearMonth) params.yearMonth = yearMonth
  return client.get('/data/export', { params, responseType: 'json' })
}

export function exportCSV(scope = 'accounting', yearMonth?: string) {
  const params: Record<string, string> = { scope }
  if (yearMonth) params.yearMonth = yearMonth
  return client.get('/data/export/csv', { params, responseType: 'blob' })
}