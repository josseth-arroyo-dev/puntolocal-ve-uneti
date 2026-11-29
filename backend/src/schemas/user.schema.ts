import { z } from 'zod';

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive('El identificador debe ser un entero positivo'),
});

export const createUserSchema = z.object({
  nombre: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(120),
  username: z
    .string()
    .trim()
    .min(3, 'El username debe tener al menos 3 caracteres')
    .max(60)
    .regex(/^[a-zA-Z0-9._-]+$/, 'El username solo permite letras, números, punto, guion y guion bajo'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres').max(100),
  rol: z.enum(['ADMIN', 'CAJERO']).default('CAJERO'),
});

export const updateUserSchema = z.object({
  nombre: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(120),
  username: z
    .string()
    .trim()
    .min(3, 'El username debe tener al menos 3 caracteres')
    .max(60)
    .regex(/^[a-zA-Z0-9._-]+$/, 'El username solo permite letras, números, punto, guion y guion bajo'),
  rol: z.enum(['ADMIN', 'CAJERO']),
  password: z
    .string()
    .max(100)
    .optional()
    .transform((v) => (v && v.trim().length > 0 ? v : undefined))
    .refine((v) => v === undefined || v.length >= 6, {
      message: 'La contraseña debe tener al menos 6 caracteres si deseas cambiarla',
    }),
});

export const updateUserStatusSchema = z.object({
  activo: z.boolean({ required_error: 'El campo activo debe ser booleano (true/false)' }),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
