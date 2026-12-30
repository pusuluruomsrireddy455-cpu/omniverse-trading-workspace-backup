import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ProviderHealthLogWhereInputSchema } from './ProviderHealthLogWhereInputSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { FloatNullableFilterSchema } from './FloatNullableFilterSchema';
import { IntFilterSchema } from './IntFilterSchema';
import { StringNullableFilterSchema } from './StringNullableFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const ProviderHealthLogWhereUniqueInputSchema: z.ZodType<Prisma.ProviderHealthLogWhereUniqueInput> = z.object({
  id: z.number().int()
})
.and(z.object({
  id: z.number().int().optional(),
  AND: z.union([ z.lazy(() => ProviderHealthLogWhereInputSchema),z.lazy(() => ProviderHealthLogWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => ProviderHealthLogWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => ProviderHealthLogWhereInputSchema),z.lazy(() => ProviderHealthLogWhereInputSchema).array() ]).optional(),
  providerId: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  status: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  circuitState: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  latencyMs: z.union([ z.lazy(() => FloatNullableFilterSchema),z.number() ]).optional().nullable(),
  consecutiveFailures: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  errorClass: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  message: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  checkedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
}).strict()) as z.ZodType<Prisma.ProviderHealthLogWhereUniqueInput>;

export default ProviderHealthLogWhereUniqueInputSchema;
