import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const BotLogAvgOrderByAggregateInputSchema: z.ZodType<Prisma.BotLogAvgOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  botId: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.BotLogAvgOrderByAggregateInput>;

export default BotLogAvgOrderByAggregateInputSchema;
