import { z } from 'zod';
import { ValidationError } from './errors';

const isBlank = (value: unknown) =>
  value === undefined || (typeof value === 'string' && value.trim() === '');

function toValidationError(error: z.ZodError, input: unknown): ValidationError {
  const details: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path.join('.') || 'body';
    details[field] ??= issue.message;
  }

  const values = (input ?? {}) as Record<string, unknown>;
  const fields = Object.keys(details);
  const missing = fields.filter((field) => isBlank(values[field]));

  if (missing.length > 0) {
    return new ValidationError(`Faltan atributos obligatorios: ${missing.join(', ')}`, details);
  }
  const [onlyField] = fields;
  const message = fields.length === 1 && onlyField ? details[onlyField] : undefined;
  return new ValidationError(message ?? 'Datos inválidos', details);
}

/** Valida `input` y lanza un ValidationError con el detalle por campo si no es válido. */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw toValidationError(result.error, input);
  }
  return result.data;
}

/** Los formularios multipart envían los campos vacíos como cadena vacía. */
export const emptyToUndefined = (value: unknown) =>
  value === '' || value === null ? undefined : value;

export const uuidParam = z.uuid('Identificador inválido');
