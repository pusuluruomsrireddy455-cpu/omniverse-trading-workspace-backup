import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntFilterSchema } from './IntFilterSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { FloatNullableFilterSchema } from './FloatNullableFilterSchema';
import { StringNullableFilterSchema } from './StringNullableFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const ProviderHealthLogWhereInputSchema: z.ZodType<Prisma.ProviderHealthLogWhereInput> = z.object({
  AND: z.union([ z.lazy(() => ProviderHealthLogWhereInputSchema),z.lazy(() => ProviderHealthLogWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => ProviderHealthLogWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => ProviderHealthLogWhereInputSchema),z.lazy(() => ProviderHealthLogWhereInputSchema).array() ]).optional(),
  id: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  providerId: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  status: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  circuitState: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  latencyMs: z.union([ z.lazy(() => FloatNullableFilterSchema),z.number() ]).optional().nullable(),
  consecutiveFailures: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  errorClass: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  message: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  checkedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
}).strict() as z.ZodType<Prisma.ProviderHealthLogWhereInput>;

export default ProviderHealthLogWhereInputSchema;
