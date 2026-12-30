import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { SortOrderInputSchema } from './SortOrderInputSchema';

export const ProviderHealthLogOrderByWithRelationInputSchema: z.ZodType<Prisma.ProviderHealthLogOrderByWithRelationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  providerId: z.lazy(() => SortOrderSchema).optional(),
  status: z.lazy(() => SortOrderSchema).optional(),
  circuitState: z.lazy(() => SortOrderSchema).optional(),
  latencyMs: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  consecutiveFailures: z.lazy(() => SortOrderSchema).optional(),
  errorClass: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  message: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  checkedAt: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.ProviderHealthLogOrderByWithRelationInput>;

export default ProviderHealthLogOrderByWithRelationInputSchema;
