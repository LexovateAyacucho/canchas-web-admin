import { z } from 'zod'

const dimensionSchema = z.string().trim().default('').refine(
  (value) => value === '' || (/^\d+(?:\.\d{1,2})?$/.test(value) && Number(value) >= 5 && Number(value) <= 200),
  'Ingresa una medida entre 5 y 200 metros, con hasta dos decimales.',
).transform((value) => value === '' ? null : Number(value))

export const courtSchema = z.object({
  localId: z.uuid(),
  courtId: z.union([z.uuid(), z.literal('')]).transform((value) => value || null),
  name: z.string().trim().min(2, 'Escribe un nombre para la cancha.').max(80),
  surface: z.string().trim().max(60),
  description: z.string().trim().default('').refine((value) => value === '' || (value.length >= 20 && value.length <= 500), 'La descripción debe tener entre 20 y 500 caracteres.'),
  lengthMeters: dimensionSchema,
  widthMeters: dimensionSchema,
  sports: z.array(z.object({
    deporte_id: z.uuid(),
    tipo: z.enum(['dedicada', 'adaptada']),
    precio: z.coerce.number().positive('El precio debe ser mayor que cero.').max(10000),
  })).min(1, 'Selecciona al menos un deporte.'),
}).refine((data) => (data.lengthMeters === null) === (data.widthMeters === null), {
  path: ['widthMeters'],
  message: 'Ingresa el largo y el ancho, o deja ambos campos vacíos.',
})

export const courtStatusSchema = z.object({
  localId: z.uuid(),
  courtId: z.uuid(),
  active: z.enum(['true', 'false']).transform((value) => value === 'true'),
})
