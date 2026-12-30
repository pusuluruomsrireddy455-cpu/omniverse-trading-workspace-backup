import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { SortOrderInputSchema } from './SortOrderInputSchema';
import { ProviderApiUsageCountOrderByAggregateInputSchema } from './ProviderApiUsageCountOrderByAggregateInputSchema';
import { ProviderApiUsageAvgOrderByAggregateInputSchema } from './ProviderApiUsageAvgOrderByAggregateInputSchema';
import { ProviderApiUsageMaxOrderByAggregateInputSchema } from './ProviderApiUsageMaxOrderByAggregateInputSchema';
import { ProviderApiUsageMinOrderByAggregateInputSchema } from './ProviderApiUsageMinOrderByAggregateInputSchema';
import { ProviderApiUsageSumOrderByAggregateInputSchema } from './ProviderApiUsageSumOrderByAggregateInputSchema';

export const ProviderApiUsageOrderByWithAggregationInputSchema: z.ZodType<Prisma.ProviderApiUsageOrderByWithAggregationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  providerId: z.lazy(() => SortOrderSchema).optional(),
  periodType: z.lazy(() => SortOrderSchema).optional(),
  periodKey: z.lazy(() => SortOrderSchema).optional(),
  requestCount: z.lazy(() => SortOrderSchema).optional(),
  cachedCount: z.lazy(() => SortOrderSchema).optional(),
  throttledCount: z.lazy(() => SortOrderSchema).optional(),
  errorCount: z.lazy(() => SortOrderSchema).optional(),
  quotaLimit: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  updatedAt: z.lazy(() => SortOrderSchema).optional(),
  _count: z.lazy(() => ProviderApiUsageCountOrderByAggregateInputSchema).optional(),
  _avg: z.lazy(() => ProviderApiUsageAvgOrderByAggregateInputSchema).optional(),
  _max: z.lazy(() => ProviderApiUsageMaxOrderByAggregateInputSchema).optional(),
  _min: z.lazy(() => ProviderApiUsageMinOrderByAggregateInputSchema).optional(),
  _sum: z.lazy(() => ProviderApiUsageSumOrderByAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.ProviderApiUsageOrderByWithAggregationInput>;

export default ProviderApiUsageOrderByWithAggregationInputSchema;
