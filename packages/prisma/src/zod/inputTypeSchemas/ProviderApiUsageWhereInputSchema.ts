import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntFilterSchema } from './IntFilterSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { IntNullableFilterSchema } from './IntNullableFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const ProviderApiUsageWhereInputSchema: z.ZodType<Prisma.ProviderApiUsageWhereInput> = z.object({
  AND: z.union([ z.lazy(() => ProviderApiUsageWhereInputSchema),z.lazy(() => ProviderApiUsageWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => ProviderApiUsageWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => ProviderApiUsageWhereInputSchema),z.lazy(() => ProviderApiUsageWhereInputSchema).array() ]).optional(),
  id: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  providerId: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  periodType: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  periodKey: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  requestCount: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  cachedCount: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  throttledCount: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  errorCount: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  quotaLimit: z.union([ z.lazy(() => IntNullableFilterSchema),z.number() ]).optional().nullable(),
  updatedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
}).strict() as z.ZodType<Prisma.ProviderApiUsageWhereInput>;

export default ProviderApiUsageWhereInputSchema;
