import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const HistoricalStrategyResultSumOrderByAggregateInputSchema: z.ZodType<Prisma.HistoricalStrategyResultSumOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  netReturnPct: z.lazy(() => SortOrderSchema).optional(),
  maxDrawdownPct: z.lazy(() => SortOrderSchema).optional(),
  sharpeRatio: z.lazy(() => SortOrderSchema).optional(),
  winRatePct: z.lazy(() => SortOrderSchema).optional(),
  tradeCount: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.HistoricalStrategyResultSumOrderByAggregateInput>;

export default HistoricalStrategyResultSumOrderByAggregateInputSchema;
