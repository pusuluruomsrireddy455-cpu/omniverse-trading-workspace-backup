import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { SortOrderInputSchema } from './SortOrderInputSchema';
import { BotCountOrderByAggregateInputSchema } from './BotCountOrderByAggregateInputSchema';
import { BotAvgOrderByAggregateInputSchema } from './BotAvgOrderByAggregateInputSchema';
import { BotMaxOrderByAggregateInputSchema } from './BotMaxOrderByAggregateInputSchema';
import { BotMinOrderByAggregateInputSchema } from './BotMinOrderByAggregateInputSchema';
import { BotSumOrderByAggregateInputSchema } from './BotSumOrderByAggregateInputSchema';

export const BotOrderByWithAggregationInputSchema: z.ZodType<Prisma.BotOrderByWithAggregationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  type: z.lazy(() => SortOrderSchema).optional(),
  name: z.lazy(() => SortOrderSchema).optional(),
  label: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  enabled: z.lazy(() => SortOrderSchema).optional(),
  logging: z.lazy(() => SortOrderSchema).optional(),
  template: z.lazy(() => SortOrderSchema).optional(),
  timeframe: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  processing: z.lazy(() => SortOrderSchema).optional(),
  createdAt: z.lazy(() => SortOrderSchema).optional(),
  settings: z.lazy(() => SortOrderSchema).optional(),
  state: z.lazy(() => SortOrderSchema).optional(),
  exchangeAccountId: z.lazy(() => SortOrderSchema).optional(),
  ownerId: z.lazy(() => SortOrderSchema).optional(),
  _count: z.lazy(() => BotCountOrderByAggregateInputSchema).optional(),
  _avg: z.lazy(() => BotAvgOrderByAggregateInputSchema).optional(),
  _max: z.lazy(() => BotMaxOrderByAggregateInputSchema).optional(),
  _min: z.lazy(() => BotMinOrderByAggregateInputSchema).optional(),
  _sum: z.lazy(() => BotSumOrderByAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotOrderByWithAggregationInput>;

export default BotOrderByWithAggregationInputSchema;
