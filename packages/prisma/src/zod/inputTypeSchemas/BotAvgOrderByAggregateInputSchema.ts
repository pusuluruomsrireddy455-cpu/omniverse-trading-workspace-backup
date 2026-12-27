import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const BotAvgOrderByAggregateInputSchema: z.ZodType<Prisma.BotAvgOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  exchangeAccountId: z.lazy(() => SortOrderSchema).optional(),
  ownerId: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.BotAvgOrderByAggregateInput>;

export default BotAvgOrderByAggregateInputSchema;
