import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { HistoricalCandleRecordCountOrderByAggregateInputSchema } from './HistoricalCandleRecordCountOrderByAggregateInputSchema';
import { HistoricalCandleRecordAvgOrderByAggregateInputSchema } from './HistoricalCandleRecordAvgOrderByAggregateInputSchema';
import { HistoricalCandleRecordMaxOrderByAggregateInputSchema } from './HistoricalCandleRecordMaxOrderByAggregateInputSchema';
import { HistoricalCandleRecordMinOrderByAggregateInputSchema } from './HistoricalCandleRecordMinOrderByAggregateInputSchema';
import { HistoricalCandleRecordSumOrderByAggregateInputSchema } from './HistoricalCandleRecordSumOrderByAggregateInputSchema';

export const HistoricalCandleRecordOrderByWithAggregationInputSchema: z.ZodType<Prisma.HistoricalCandleRecordOrderByWithAggregationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  instrumentId: z.lazy(() => SortOrderSchema).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  timeframe: z.lazy(() => SortOrderSchema).optional(),
  timestamp: z.lazy(() => SortOrderSchema).optional(),
  open: z.lazy(() => SortOrderSchema).optional(),
  high: z.lazy(() => SortOrderSchema).optional(),
  low: z.lazy(() => SortOrderSchema).optional(),
  close: z.lazy(() => SortOrderSchema).optional(),
  volume: z.lazy(() => SortOrderSchema).optional(),
  currency: z.lazy(() => SortOrderSchema).optional(),
  provider: z.lazy(() => SortOrderSchema).optional(),
  classification: z.lazy(() => SortOrderSchema).optional(),
  retrievedAt: z.lazy(() => SortOrderSchema).optional(),
  _count: z.lazy(() => HistoricalCandleRecordCountOrderByAggregateInputSchema).optional(),
  _avg: z.lazy(() => HistoricalCandleRecordAvgOrderByAggregateInputSchema).optional(),
  _max: z.lazy(() => HistoricalCandleRecordMaxOrderByAggregateInputSchema).optional(),
  _min: z.lazy(() => HistoricalCandleRecordMinOrderByAggregateInputSchema).optional(),
  _sum: z.lazy(() => HistoricalCandleRecordSumOrderByAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordOrderByWithAggregationInput>;

export default HistoricalCandleRecordOrderByWithAggregationInputSchema;
