import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntWithAggregatesFilterSchema } from './IntWithAggregatesFilterSchema';
import { StringWithAggregatesFilterSchema } from './StringWithAggregatesFilterSchema';
import { FloatNullableWithAggregatesFilterSchema } from './FloatNullableWithAggregatesFilterSchema';
import { StringNullableWithAggregatesFilterSchema } from './StringNullableWithAggregatesFilterSchema';
import { DateTimeWithAggregatesFilterSchema } from './DateTimeWithAggregatesFilterSchema';

export const ProviderHealthLogScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.ProviderHealthLogScalarWhereWithAggregatesInput> = z.object({
  AND: z.union([ z.lazy(() => ProviderHealthLogScalarWhereWithAggregatesInputSchema),z.lazy(() => ProviderHealthLogScalarWhereWithAggregatesInputSchema).array() ]).optional(),
  OR: z.lazy(() => ProviderHealthLogScalarWhereWithAggregatesInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => ProviderHealthLogScalarWhereWithAggregatesInputSchema),z.lazy(() => ProviderHealthLogScalarWhereWithAggregatesInputSchema).array() ]).optional(),
  id: z.union([ z.lazy(() => IntWithAggregatesFilterSchema),z.number() ]).optional(),
  providerId: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  status: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  circuitState: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  latencyMs: z.union([ z.lazy(() => FloatNullableWithAggregatesFilterSchema),z.number() ]).optional().nullable(),
  consecutiveFailures: z.union([ z.lazy(() => IntWithAggregatesFilterSchema),z.number() ]).optional(),
  errorClass: z.union([ z.lazy(() => StringNullableWithAggregatesFilterSchema),z.string() ]).optional().nullable(),
  message: z.union([ z.lazy(() => StringNullableWithAggregatesFilterSchema),z.string() ]).optional().nullable(),
  checkedAt: z.union([ z.lazy(() => DateTimeWithAggregatesFilterSchema),z.coerce.date() ]).optional(),
}).strict() as z.ZodType<Prisma.ProviderHealthLogScalarWhereWithAggregatesInput>;

export default ProviderHealthLogScalarWhereWithAggregatesInputSchema;
