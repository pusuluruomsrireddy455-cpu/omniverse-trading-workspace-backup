import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const ProviderApiUsageCountOrderByAggregateInputSchema: z.ZodType<Prisma.ProviderApiUsageCountOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  providerId: z.lazy(() => SortOrderSchema).optional(),
  periodType: z.lazy(() => SortOrderSchema).optional(),
  periodKey: z.lazy(() => SortOrderSchema).optional(),
  requestCount: z.lazy(() => SortOrderSchema).optional(),
  cachedCount: z.lazy(() => SortOrderSchema).optional(),
  throttledCount: z.lazy(() => SortOrderSchema).optional(),
  errorCount: z.lazy(() => SortOrderSchema).optional(),
  quotaLimit: z.lazy(() => SortOrderSchema).optional(),
  updatedAt: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.ProviderApiUsageCountOrderByAggregateInput>;

export default ProviderApiUsageCountOrderByAggregateInputSchema;
