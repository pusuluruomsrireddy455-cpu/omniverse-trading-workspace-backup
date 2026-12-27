import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const BotLogSumOrderByAggregateInputSchema: z.ZodType<Prisma.BotLogSumOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  botId: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.BotLogSumOrderByAggregateInput>;

export default BotLogSumOrderByAggregateInputSchema;
