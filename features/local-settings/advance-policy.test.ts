import { describe, expect, it } from 'vitest'
import { getMinimumAdvanceDescription, getMinimumAdvanceValidationMessage } from './advance-policy'

describe('advance policy messages', () => {
  it('muestra el mínimo global de forma explícita para el propietario', () => {
    expect(getMinimumAdvanceDescription(25)).toBe(
      'Grassly exige un adelanto mínimo de 25%. Puedes configurar un porcentaje mayor para tu local.',
    )
  })

  it('explica en qué consiste la validación del mínimo', () => {
    expect(getMinimumAdvanceValidationMessage(12.5)).toBe(
      'El adelanto debe ser de al menos 12.5%, según la política vigente de Grassly.',
    )
  })
})
