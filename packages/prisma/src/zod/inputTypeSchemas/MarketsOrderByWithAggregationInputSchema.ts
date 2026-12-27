import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { MarketsCountOrderByAggregateInputSchema } from './MarketsCountOrderByAggregateInputSchema';
import { MarketsMaxOrderByAggregateInputSchema } from './MarketsMaxOrderByAggregateInputSchema';
import { MarketsMinOrderByAggregateInputSchema } from './MarketsMinOrderByAggregateInputSchema';

export const MarketsOrderByWithAggregationInputSchema: z.ZodType<Prisma.MarketsOrderByWithAggregationInput> = z.object({
  exchangeCode: z.lazy(() => SortOrderSchema).optional(),
  markets: z.lazy(() => SortOrderSchema).optional(),
  updatedAt: z.lazy(() => SortOrderSchema).optional(),
  _count: z.lazy(() => MarketsCountOrderByAggregateInputSchema).optional(),
  _max: z.lazy(() => MarketsMaxOrderByAggregateInputSchema).optional(),
  _min: z.lazy(() => MarketsMinOrderByAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.MarketsOrderByWithAggregationInput>;

export default MarketsOrderByWithAggregationInputSchema;
