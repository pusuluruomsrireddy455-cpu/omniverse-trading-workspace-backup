import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntWithAggregatesFilterSchema } from './IntWithAggregatesFilterSchema';
import { StringWithAggregatesFilterSchema } from './StringWithAggregatesFilterSchema';
import { DateTimeWithAggregatesFilterSchema } from './DateTimeWithAggregatesFilterSchema';
import { FloatWithAggregatesFilterSchema } from './FloatWithAggregatesFilterSchema';

export const HistoricalCandleRecordScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.HistoricalCandleRecordScalarWhereWithAggregatesInput> = z.object({
  AND: z.union([ z.lazy(() => HistoricalCandleRecordScalarWhereWithAggregatesInputSchema),z.lazy(() => HistoricalCandleRecordScalarWhereWithAggregatesInputSchema).array() ]).optional(),
  OR: z.lazy(() => HistoricalCandleRecordScalarWhereWithAggregatesInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => HistoricalCandleRecordScalarWhereWithAggregatesInputSchema),z.lazy(() => HistoricalCandleRecordScalarWhereWithAggregatesInputSchema).array() ]).optional(),
  id: z.union([ z.lazy(() => IntWithAggregatesFilterSchema),z.number() ]).optional(),
  instrumentId: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  symbol: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  timeframe: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  timestamp: z.union([ z.lazy(() => DateTimeWithAggregatesFilterSchema),z.coerce.date() ]).optional(),
  open: z.union([ z.lazy(() => FloatWithAggregatesFilterSchema),z.number() ]).optional(),
  high: z.union([ z.lazy(() => FloatWithAggregatesFilterSchema),z.number() ]).optional(),
  low: z.union([ z.lazy(() => FloatWithAggregatesFilterSchema),z.number() ]).optional(),
  close: z.union([ z.lazy(() => FloatWithAggregatesFilterSchema),z.number() ]).optional(),
  volume: z.union([ z.lazy(() => FloatWithAggregatesFilterSchema),z.number() ]).optional(),
  currency: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  provider: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  classification: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  retrievedAt: z.union([ z.lazy(() => DateTimeWithAggregatesFilterSchema),z.coerce.date() ]).optional(),
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordScalarWhereWithAggregatesInput>;

export default HistoricalCandleRecordScalarWhereWithAggregatesInputSchema;
