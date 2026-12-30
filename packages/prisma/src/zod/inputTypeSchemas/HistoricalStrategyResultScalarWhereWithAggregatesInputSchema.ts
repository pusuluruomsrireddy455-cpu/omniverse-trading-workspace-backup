import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntWithAggregatesFilterSchema } from './IntWithAggregatesFilterSchema';
import { StringWithAggregatesFilterSchema } from './StringWithAggregatesFilterSchema';
import { FloatWithAggregatesFilterSchema } from './FloatWithAggregatesFilterSchema';
import { DateTimeWithAggregatesFilterSchema } from './DateTimeWithAggregatesFilterSchema';

export const HistoricalStrategyResultScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.HistoricalStrategyResultScalarWhereWithAggregatesInput> = z.object({
  AND: z.union([ z.lazy(() => HistoricalStrategyResultScalarWhereWithAggregatesInputSchema),z.lazy(() => HistoricalStrategyResultScalarWhereWithAggregatesInputSchema).array() ]).optional(),
  OR: z.lazy(() => HistoricalStrategyResultScalarWhereWithAggregatesInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => HistoricalStrategyResultScalarWhereWithAggregatesInputSchema),z.lazy(() => HistoricalStrategyResultScalarWhereWithAggregatesInputSchema).array() ]).optional(),
  id: z.union([ z.lazy(() => IntWithAggregatesFilterSchema),z.number() ]).optional(),
  runId: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  strategyId: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  symbol: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  timeframe: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  provider: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  netReturnPct: z.union([ z.lazy(() => FloatWithAggregatesFilterSchema),z.number() ]).optional(),
  maxDrawdownPct: z.union([ z.lazy(() => FloatWithAggregatesFilterSchema),z.number() ]).optional(),
  sharpeRatio: z.union([ z.lazy(() => FloatWithAggregatesFilterSchema),z.number() ]).optional(),
  winRatePct: z.union([ z.lazy(() => FloatWithAggregatesFilterSchema),z.number() ]).optional(),
  tradeCount: z.union([ z.lazy(() => IntWithAggregatesFilterSchema),z.number() ]).optional(),
  validationStatus: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  metricsJson: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  createdAt: z.union([ z.lazy(() => DateTimeWithAggregatesFilterSchema),z.coerce.date() ]).optional(),
}).strict() as z.ZodType<Prisma.HistoricalStrategyResultScalarWhereWithAggregatesInput>;

export default HistoricalStrategyResultScalarWhereWithAggregatesInputSchema;
