import { z } from 'zod';

const nullableText = (max) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z.string().trim().max(max).nullable().optional(),
  );

const optionalPhone = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z
    .string()
    .trim()
    .regex(/^[+\d\s().-]{5,30}$/, 'Teléfono inválido')
    .nullable()
    .optional(),
);

const checkbox = z.preprocess(
  (value) => value === true || value === 'true' || value === 'on' || value === '1',
  z.boolean(),
);

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa una fecha válida');

const email = z.string().trim().toLowerCase().email('Correo inválido');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Ingresa tu contraseña').max(72),
});

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Ingresa tu nombre').max(80),
    email,
    password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(72),
    confirm: z.string(),
    commune: nullableText(80),
  })
  .refine((data) => data.password === data.confirm, {
    path: ['confirm'],
    message: 'Las contraseñas no coinciden',
  });

export const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(3, 'El comentario es muy corto')
    .max(1200, 'El comentario no puede superar los 1200 caracteres'),
});

export const specialistSchema = z.object({
  name: z.string().trim().min(2, 'Ingresa el nombre').max(100),
  specialty: z.string().trim().min(2, 'Elige una especialidad').max(80),
  commune: z.string().trim().min(2, 'Ingresa la comuna').max(80),
  workplace: nullableText(150),
  attention_type: z.enum(['Público', 'Privado', 'Público y privado']),
  phone: optionalPhone,
  fonasa: checkbox,
  isapre: checkbox,
});

export const schoolSchema = z.object({
  name: z.string().trim().min(2, 'Ingresa el nombre del colegio').max(150),
  dependency: z.enum([
    'Municipal',
    'Particular subvencionado',
    'Escuela especial',
    'Particular pagado',
  ]),
  commune: z.string().trim().min(2, 'Ingresa la comuna').max(80),
  phone: optionalPhone,
  pie_diagnoses: z.preprocess(
    (value) => (Array.isArray(value) ? value : value ? [value] : []),
    z.array(z.string().trim().min(2).max(100)).max(20),
  ),
  has_openings: checkbox,
});

export const hospitalSchema = z.object({
  name: z.string().trim().min(2, 'Ingresa el nombre').max(150),
  subtitle: nullableText(120),
  commune: z.string().trim().min(2, 'Ingresa la comuna').max(80),
  attention_type: z.enum(['Público', 'Privado', 'Público y privado']),
  phone: optionalPhone,
  hours: nullableText(120),
  fonasa: checkbox,
  isapre: checkbox,
  specialists: nullableText(300),
});

export const childSchema = z.object({
  name: z.string().trim().min(2, 'Ingresa el nombre').max(80),
  birthdate: z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? null : value),
    isoDate.nullable(),
  ),
  diagnosis_id: z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? null : Number(value)),
    z.number().int().positive().nullable(),
  ),
  notes: nullableText(500),
});

export const milestoneSchema = z.object({
  title: z.string().trim().min(3, 'Describe el hito').max(160),
  happened_on: isoDate,
});

export const appointmentSchema = z.object({
  title: z.string().trim().min(3, 'Describe el control').max(160),
  scheduled_on: isoDate,
  specialist_name: nullableText(120),
});

export const roleSchema = z.object({
  role: z.enum(['family', 'admin']),
});

export function parseForm(schema, body) {
  const result = schema.safeParse(body);
  if (result.success) {
    return { data: result.data, errors: {}, errorList: [] };
  }

  const errors = {};
  const errorList = [];
  for (const issue of result.error.issues) {
    const key = issue.path[0] || 'form';
    if (!errors[key]) errors[key] = issue.message;
    if (!errorList.includes(issue.message)) errorList.push(issue.message);
  }
  return { data: null, errors, errorList };
}
