import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const ProviderApiUsageAvgOrderByAggregateInputSchema: z.ZodType<Prisma.ProviderApiUsageAvgOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  requestCount: z.lazy(() => SortOrderSchema).optional(),
  cachedCount: z.lazy(() => SortOrderSchema).optional(),
  throttledCount: z.lazy(() => SortOrderSchema).optional(),
  errorCount: z.lazy(() => SortOrderSchema).optional(),
  quotaLimit: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.ProviderApiUsageAvgOrderByAggregateInput>;

export default ProviderApiUsageAvgOrderByAggregateInputSchema;
