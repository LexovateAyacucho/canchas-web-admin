export function localPhone(value: string | null | undefined) {
  return (value ?? '').trim().replace(/^\+51(?=9\d{8}$)/, '')
}
