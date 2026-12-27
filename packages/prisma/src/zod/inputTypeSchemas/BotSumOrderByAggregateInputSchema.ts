import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const BotSumOrderByAggregateInputSchema: z.ZodType<Prisma.BotSumOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  exchangeAccountId: z.lazy(() => SortOrderSchema).optional(),
  ownerId: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.BotSumOrderByAggregateInput>;

export default BotSumOrderByAggregateInputSchema;
