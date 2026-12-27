import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { SortOrderInputSchema } from './SortOrderInputSchema';
import { PaperOrderCountOrderByAggregateInputSchema } from './PaperOrderCountOrderByAggregateInputSchema';
import { PaperOrderAvgOrderByAggregateInputSchema } from './PaperOrderAvgOrderByAggregateInputSchema';
import { PaperOrderMaxOrderByAggregateInputSchema } from './PaperOrderMaxOrderByAggregateInputSchema';
import { PaperOrderMinOrderByAggregateInputSchema } from './PaperOrderMinOrderByAggregateInputSchema';
import { PaperOrderSumOrderByAggregateInputSchema } from './PaperOrderSumOrderByAggregateInputSchema';

export const PaperOrderOrderByWithAggregationInputSchema: z.ZodType<Prisma.PaperOrderOrderByWithAggregationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  type: z.lazy(() => SortOrderSchema).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  side: z.lazy(() => SortOrderSchema).optional(),
  quantity: z.lazy(() => SortOrderSchema).optional(),
  price: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  filledPrice: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  lastTradeTimestamp: z.lazy(() => SortOrderSchema).optional(),
  status: z.lazy(() => SortOrderSchema).optional(),
  fee: z.lazy(() => SortOrderSchema).optional(),
  createdAt: z.lazy(() => SortOrderSchema).optional(),
  _count: z.lazy(() => PaperOrderCountOrderByAggregateInputSchema).optional(),
  _avg: z.lazy(() => PaperOrderAvgOrderByAggregateInputSchema).optional(),
  _max: z.lazy(() => PaperOrderMaxOrderByAggregateInputSchema).optional(),
  _min: z.lazy(() => PaperOrderMinOrderByAggregateInputSchema).optional(),
  _sum: z.lazy(() => PaperOrderSumOrderByAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.PaperOrderOrderByWithAggregationInput>;

export default PaperOrderOrderByWithAggregationInputSchema;
