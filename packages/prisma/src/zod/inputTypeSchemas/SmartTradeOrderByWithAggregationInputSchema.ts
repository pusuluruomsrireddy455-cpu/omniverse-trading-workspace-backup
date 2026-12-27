import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { SortOrderInputSchema } from './SortOrderInputSchema';
import { SmartTradeCountOrderByAggregateInputSchema } from './SmartTradeCountOrderByAggregateInputSchema';
import { SmartTradeAvgOrderByAggregateInputSchema } from './SmartTradeAvgOrderByAggregateInputSchema';
import { SmartTradeMaxOrderByAggregateInputSchema } from './SmartTradeMaxOrderByAggregateInputSchema';
import { SmartTradeMinOrderByAggregateInputSchema } from './SmartTradeMinOrderByAggregateInputSchema';
import { SmartTradeSumOrderByAggregateInputSchema } from './SmartTradeSumOrderByAggregateInputSchema';

export const SmartTradeOrderByWithAggregationInputSchema: z.ZodType<Prisma.SmartTradeOrderByWithAggregationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  type: z.lazy(() => SortOrderSchema).optional(),
  entryType: z.lazy(() => SortOrderSchema).optional(),
  takeProfitType: z.lazy(() => SortOrderSchema).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  ref: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  exchangeAccountId: z.lazy(() => SortOrderSchema).optional(),
  botId: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  ownerId: z.lazy(() => SortOrderSchema).optional(),
  createdAt: z.lazy(() => SortOrderSchema).optional(),
  updatedAt: z.lazy(() => SortOrderSchema).optional(),
  _count: z.lazy(() => SmartTradeCountOrderByAggregateInputSchema).optional(),
  _avg: z.lazy(() => SmartTradeAvgOrderByAggregateInputSchema).optional(),
  _max: z.lazy(() => SmartTradeMaxOrderByAggregateInputSchema).optional(),
  _min: z.lazy(() => SmartTradeMinOrderByAggregateInputSchema).optional(),
  _sum: z.lazy(() => SmartTradeSumOrderByAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.SmartTradeOrderByWithAggregationInput>;

export default SmartTradeOrderByWithAggregationInputSchema;
