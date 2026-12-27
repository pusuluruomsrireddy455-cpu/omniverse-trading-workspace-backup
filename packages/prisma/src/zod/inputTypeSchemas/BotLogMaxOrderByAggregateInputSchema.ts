import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const BotLogMaxOrderByAggregateInputSchema: z.ZodType<Prisma.BotLogMaxOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  action: z.lazy(() => SortOrderSchema).optional(),
  triggerEventType: z.lazy(() => SortOrderSchema).optional(),
  context: z.lazy(() => SortOrderSchema).optional(),
  error: z.lazy(() => SortOrderSchema).optional(),
  startedAt: z.lazy(() => SortOrderSchema).optional(),
  endedAt: z.lazy(() => SortOrderSchema).optional(),
  createdAt: z.lazy(() => SortOrderSchema).optional(),
  botId: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.BotLogMaxOrderByAggregateInput>;

export default BotLogMaxOrderByAggregateInputSchema;
