import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const ProviderHealthLogCountOrderByAggregateInputSchema: z.ZodType<Prisma.ProviderHealthLogCountOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  providerId: z.lazy(() => SortOrderSchema).optional(),
  status: z.lazy(() => SortOrderSchema).optional(),
  circuitState: z.lazy(() => SortOrderSchema).optional(),
  latencyMs: z.lazy(() => SortOrderSchema).optional(),
  consecutiveFailures: z.lazy(() => SortOrderSchema).optional(),
  errorClass: z.lazy(() => SortOrderSchema).optional(),
  message: z.lazy(() => SortOrderSchema).optional(),
  checkedAt: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.ProviderHealthLogCountOrderByAggregateInput>;

export default ProviderHealthLogCountOrderByAggregateInputSchema;
