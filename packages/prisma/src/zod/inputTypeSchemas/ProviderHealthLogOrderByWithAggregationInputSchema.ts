import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { SortOrderInputSchema } from './SortOrderInputSchema';
import { ProviderHealthLogCountOrderByAggregateInputSchema } from './ProviderHealthLogCountOrderByAggregateInputSchema';
import { ProviderHealthLogAvgOrderByAggregateInputSchema } from './ProviderHealthLogAvgOrderByAggregateInputSchema';
import { ProviderHealthLogMaxOrderByAggregateInputSchema } from './ProviderHealthLogMaxOrderByAggregateInputSchema';
import { ProviderHealthLogMinOrderByAggregateInputSchema } from './ProviderHealthLogMinOrderByAggregateInputSchema';
import { ProviderHealthLogSumOrderByAggregateInputSchema } from './ProviderHealthLogSumOrderByAggregateInputSchema';

export const ProviderHealthLogOrderByWithAggregationInputSchema: z.ZodType<Prisma.ProviderHealthLogOrderByWithAggregationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  providerId: z.lazy(() => SortOrderSchema).optional(),
  status: z.lazy(() => SortOrderSchema).optional(),
  circuitState: z.lazy(() => SortOrderSchema).optional(),
  latencyMs: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  consecutiveFailures: z.lazy(() => SortOrderSchema).optional(),
  errorClass: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  message: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  checkedAt: z.lazy(() => SortOrderSchema).optional(),
  _count: z.lazy(() => ProviderHealthLogCountOrderByAggregateInputSchema).optional(),
  _avg: z.lazy(() => ProviderHealthLogAvgOrderByAggregateInputSchema).optional(),
  _max: z.lazy(() => ProviderHealthLogMaxOrderByAggregateInputSchema).optional(),
  _min: z.lazy(() => ProviderHealthLogMinOrderByAggregateInputSchema).optional(),
  _sum: z.lazy(() => ProviderHealthLogSumOrderByAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.ProviderHealthLogOrderByWithAggregationInput>;

export default ProviderHealthLogOrderByWithAggregationInputSchema;
