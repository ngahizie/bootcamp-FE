export function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext) {
    return '/admin'
  }
  if (!rawNext.startsWith('/') || rawNext.startsWith('//') || rawNext.startsWith('/admin/login')) {
    return '/admin'
  }
  return rawNext
}
