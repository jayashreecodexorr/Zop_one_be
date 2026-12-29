import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { z } from 'zod';
import type { SwaggerSchema, ApiDocsOptions } from '@common/types/api.types';
import { toSnake } from '@common/utils/case.util';

/** Field names in "properties" and "required" become snake_case; schema keywords stay as they are. */
const snakeSchema = (node: unknown): unknown => {
  if (Array.isArray(node)) {
    return node.map(snakeSchema);
  }
  if (node === null || typeof node !== 'object') {
    return node;
  }
  return Object.fromEntries(
    Object.entries(node as Record<string, unknown>).map(([key, value]) => {
      if (key === 'properties' && value && typeof value === 'object') {
        const fields = Object.entries(value as Record<string, unknown>).map(([name, field]) => [
          toSnake(name),
          snakeSchema(field),
        ]);
        return [key, Object.fromEntries(fields)];
      }
      if (key === 'required' && Array.isArray(value)) {
        return [
          key,
          (value as unknown[]).map((name) => (typeof name === 'string' ? toSnake(name) : name)),
        ];
      }
      return [key, snakeSchema(value)];
    }),
  );
};

/** A date of a query becomes a Date, which JSON Schema has no word for; it is shown as any text. */
const toSwaggerSchema = (schema: z.ZodType, io: 'input' | 'output'): SwaggerSchema =>
  snakeSchema(
    z.toJSONSchema(schema, { target: 'openapi-3.0', io, unrepresentable: 'any' }),
  ) as SwaggerSchema;

/** Swagger docs built from the same Zod schemas that validate the request. */
export function ApiDocs({ summary, body, query }: ApiDocsOptions): MethodDecorator {
  const decorators: MethodDecorator[] = [ApiOperation({ summary })];
  if (body) {
    decorators.push(ApiBody({ schema: toSwaggerSchema(body, 'input') }));
  }
  for (const [name, field] of Object.entries(query?.shape ?? {})) {
    const fieldSchema = field as z.ZodType;
    const required = !fieldSchema.safeParse(undefined).success;
    decorators.push(
      ApiQuery({ name: toSnake(name), required, schema: toSwaggerSchema(fieldSchema, 'output') }),
    );
  }
  return applyDecorators(...decorators);
}
