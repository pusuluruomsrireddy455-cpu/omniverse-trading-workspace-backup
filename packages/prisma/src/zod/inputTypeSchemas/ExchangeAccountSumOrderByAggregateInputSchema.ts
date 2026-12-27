import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const ExchangeAccountSumOrderByAggregateInputSchema: z.ZodType<Prisma.ExchangeAccountSumOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  ownerId: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountSumOrderByAggregateInput>;

export default ExchangeAccountSumOrderByAggregateInputSchema;
