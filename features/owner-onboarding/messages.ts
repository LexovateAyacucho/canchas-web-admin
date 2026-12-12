export const ownerApplicationMessages = {
  invalidFields: 'Revisa los campos indicados',
  sessionExpired: 'Tu sesión expiró',
  permissionDenied: 'No tienes permiso para realizar esta acción',
  activeApplication: 'Ya tienes una solicitud activa en proceso de revisión',
  operationFailed: 'No se pudo completar la operación',
  phoneAlreadyUsed: 'Este número de celular ya está registrado en otra cuenta.',
  dniAlreadyUsed: 'Este DNI ya está registrado en otra cuenta.',
  submitted: 'Solicitud enviada',
} as const

export function ownerApplicationDuplicateFieldErrors(error: unknown) {
  if (!error || typeof error !== 'object') return undefined

  const candidate = error as { code?: unknown; message?: unknown; details?: unknown }
  if (candidate.code !== '23505') return undefined

  const message = typeof candidate.message === 'string' ? candidate.message : ''
  const details = typeof candidate.details === 'string' ? candidate.details : ''

  if (/\bidx_perfiles_telefono\b/.test(message) || /\bKey \(telefono\)=/.test(details)) {
    return { telefono: [ownerApplicationMessages.phoneAlreadyUsed] }
  }

  if (/\bidx_perfiles_dni\b/.test(message) || /\bKey \(dni\)=/.test(details)) {
    return { dni: [ownerApplicationMessages.dniAlreadyUsed] }
  }

  return undefined
}

export function translateOwnerApplicationError(error: unknown): string {
  if (!error || typeof error !== 'object') {
    return ownerApplicationMessages.operationFailed
  }

  const candidate = error as { code?: unknown; status?: unknown }
  const code = typeof candidate.code === 'string' ? candidate.code : ''
  const status = typeof candidate.status === 'number' ? candidate.status : null

  if (status === 401 || code === 'PGRST301' || code === 'refresh_token_not_found') {
    return ownerApplicationMessages.sessionExpired
  }

  if (status === 403 || code === '42501') {
    return ownerApplicationMessages.permissionDenied
  }

  if (['22P02', '23502', '23503', '23505', '23514'].includes(code)) {
    return ownerApplicationMessages.invalidFields
  }

  return ownerApplicationMessages.operationFailed
}
