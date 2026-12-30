import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { HistoricalStrategyResultWhereInputSchema } from './HistoricalStrategyResultWhereInputSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { FloatFilterSchema } from './FloatFilterSchema';
import { IntFilterSchema } from './IntFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const HistoricalStrategyResultWhereUniqueInputSchema: z.ZodType<Prisma.HistoricalStrategyResultWhereUniqueInput> = z.union([
  z.object({
    id: z.number().int(),
    runId: z.string()
  }),
  z.object({
    id: z.number().int(),
  }),
  z.object({
    runId: z.string(),
  }),
])
.and(z.object({
  id: z.number().int().optional(),
  runId: z.string().optional(),
  AND: z.union([ z.lazy(() => HistoricalStrategyResultWhereInputSchema),z.lazy(() => HistoricalStrategyResultWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => HistoricalStrategyResultWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => HistoricalStrategyResultWhereInputSchema),z.lazy(() => HistoricalStrategyResultWhereInputSchema).array() ]).optional(),
  strategyId: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  symbol: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  timeframe: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  provider: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  netReturnPct: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
  maxDrawdownPct: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
  sharpeRatio: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
  winRatePct: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
  tradeCount: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  validationStatus: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  metricsJson: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  createdAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
}).strict()) as z.ZodType<Prisma.HistoricalStrategyResultWhereUniqueInput>;

export default HistoricalStrategyResultWhereUniqueInputSchema;
