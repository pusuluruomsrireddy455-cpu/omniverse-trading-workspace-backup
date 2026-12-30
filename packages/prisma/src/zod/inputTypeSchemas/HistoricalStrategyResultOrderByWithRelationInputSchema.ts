import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const HistoricalStrategyResultOrderByWithRelationInputSchema: z.ZodType<Prisma.HistoricalStrategyResultOrderByWithRelationInput> = z.object({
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
  createdAt: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.HistoricalStrategyResultOrderByWithRelationInput>;

export default HistoricalStrategyResultOrderByWithRelationInputSchema;
