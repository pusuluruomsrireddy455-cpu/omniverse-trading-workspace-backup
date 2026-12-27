import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const ExchangeAccountAvgOrderByAggregateInputSchema: z.ZodType<Prisma.ExchangeAccountAvgOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  ownerId: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountAvgOrderByAggregateInput>;

export default ExchangeAccountAvgOrderByAggregateInputSchema;
