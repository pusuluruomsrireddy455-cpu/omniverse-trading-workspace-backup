import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { SortOrderInputSchema } from './SortOrderInputSchema';
import { BotLogCountOrderByAggregateInputSchema } from './BotLogCountOrderByAggregateInputSchema';
import { BotLogAvgOrderByAggregateInputSchema } from './BotLogAvgOrderByAggregateInputSchema';
import { BotLogMaxOrderByAggregateInputSchema } from './BotLogMaxOrderByAggregateInputSchema';
import { BotLogMinOrderByAggregateInputSchema } from './BotLogMinOrderByAggregateInputSchema';
import { BotLogSumOrderByAggregateInputSchema } from './BotLogSumOrderByAggregateInputSchema';

export const BotLogOrderByWithAggregationInputSchema: z.ZodType<Prisma.BotLogOrderByWithAggregationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  action: z.lazy(() => SortOrderSchema).optional(),
  triggerEventType: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  context: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  error: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  startedAt: z.lazy(() => SortOrderSchema).optional(),
  endedAt: z.lazy(() => SortOrderSchema).optional(),
  createdAt: z.lazy(() => SortOrderSchema).optional(),
  botId: z.lazy(() => SortOrderSchema).optional(),
  _count: z.lazy(() => BotLogCountOrderByAggregateInputSchema).optional(),
  _avg: z.lazy(() => BotLogAvgOrderByAggregateInputSchema).optional(),
  _max: z.lazy(() => BotLogMaxOrderByAggregateInputSchema).optional(),
  _min: z.lazy(() => BotLogMinOrderByAggregateInputSchema).optional(),
  _sum: z.lazy(() => BotLogSumOrderByAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotLogOrderByWithAggregationInput>;

export default BotLogOrderByWithAggregationInputSchema;
