import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const HistoricalCandleRecordAvgOrderByAggregateInputSchema: z.ZodType<Prisma.HistoricalCandleRecordAvgOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  open: z.lazy(() => SortOrderSchema).optional(),
  high: z.lazy(() => SortOrderSchema).optional(),
  low: z.lazy(() => SortOrderSchema).optional(),
  close: z.lazy(() => SortOrderSchema).optional(),
  volume: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordAvgOrderByAggregateInput>;

export default HistoricalCandleRecordAvgOrderByAggregateInputSchema;
