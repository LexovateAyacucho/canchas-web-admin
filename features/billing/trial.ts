import type { LocalSummary } from '@/lib/auth/access'

export function limaDate(now: Date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now)
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function formatTrialDate(value: string) {
  const date = new Date(`${value}T12:00:00Z`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'long', timeZone: 'America/Lima',
  }).format(date)
}

export function trialDaysRemaining(endsAt: string, now: Date = new Date()) {
  const today = Date.parse(`${limaDate(now)}T00:00:00Z`)
  const end = Date.parse(`${endsAt}T00:00:00Z`)
  return Number.isNaN(end) ? 0 : Math.max(0, Math.floor((end - today) / 86_400_000) + 1)
}

export function trialPeriods(locals: readonly LocalSummary[], now: Date = new Date()) {
  const today = limaDate(now)
  const trials = locals.filter((local) => local.fecha_fin_trial &&
    (local.estado === 'trial' || local.estado === 'en_gracia'))
  return {
    active: trials.filter((local) => local.estado === 'trial' && local.fecha_fin_trial! >= today),
    expired: trials.filter((local) => local.fecha_fin_trial! < today),
  }
}
