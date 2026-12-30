import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const HistoricalCandleRecordCountOrderByAggregateInputSchema: z.ZodType<Prisma.HistoricalCandleRecordCountOrderByAggregateInput> = z.object({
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
  retrievedAt: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordCountOrderByAggregateInput>;

export default HistoricalCandleRecordCountOrderByAggregateInputSchema;
