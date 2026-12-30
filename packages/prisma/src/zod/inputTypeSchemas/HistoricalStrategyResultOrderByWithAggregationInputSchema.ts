import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { HistoricalStrategyResultCountOrderByAggregateInputSchema } from './HistoricalStrategyResultCountOrderByAggregateInputSchema';
import { HistoricalStrategyResultAvgOrderByAggregateInputSchema } from './HistoricalStrategyResultAvgOrderByAggregateInputSchema';
import { HistoricalStrategyResultMaxOrderByAggregateInputSchema } from './HistoricalStrategyResultMaxOrderByAggregateInputSchema';
import { HistoricalStrategyResultMinOrderByAggregateInputSchema } from './HistoricalStrategyResultMinOrderByAggregateInputSchema';
import { HistoricalStrategyResultSumOrderByAggregateInputSchema } from './HistoricalStrategyResultSumOrderByAggregateInputSchema';

export const HistoricalStrategyResultOrderByWithAggregationInputSchema: z.ZodType<Prisma.HistoricalStrategyResultOrderByWithAggregationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  runId: z.lazy(() => SortOrderSchema).optional(),
  strategyId: z.lazy(() => SortOrderSchema).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  timeframe: z.lazy(() => SortOrderSchema).optional(),
  provider: z.lazy(() => SortOrderSchema).optional(),
  netReturnPct: z.lazy(() => SortOrderSchema).optional(),
  maxDrawdownPct: z.lazy(() => SortOrderSchema).optional(),
  sharpeRatio: z.lazy(() => SortOrderSchema).optional(),
  winRatePct: z.lazy(() => SortOrderSchema).optional(),
  tradeCount: z.lazy(() => SortOrderSchema).optional(),
  validationStatus: z.lazy(() => SortOrderSchema).optional(),
  metricsJson: z.lazy(() => SortOrderSchema).optional(),
  createdAt: z.lazy(() => SortOrderSchema).optional(),
  _count: z.lazy(() => HistoricalStrategyResultCountOrderByAggregateInputSchema).optional(),
  _avg: z.lazy(() => HistoricalStrategyResultAvgOrderByAggregateInputSchema).optional(),
  _max: z.lazy(() => HistoricalStrategyResultMaxOrderByAggregateInputSchema).optional(),
  _min: z.lazy(() => HistoricalStrategyResultMinOrderByAggregateInputSchema).optional(),
  _sum: z.lazy(() => HistoricalStrategyResultSumOrderByAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.HistoricalStrategyResultOrderByWithAggregationInput>;

export default HistoricalStrategyResultOrderByWithAggregationInputSchema;
