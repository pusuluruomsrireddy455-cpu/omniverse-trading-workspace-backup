import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const ProviderHealthLogSumOrderByAggregateInputSchema: z.ZodType<Prisma.ProviderHealthLogSumOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  latencyMs: z.lazy(() => SortOrderSchema).optional(),
  consecutiveFailures: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.ProviderHealthLogSumOrderByAggregateInput>;

export default ProviderHealthLogSumOrderByAggregateInputSchema;
