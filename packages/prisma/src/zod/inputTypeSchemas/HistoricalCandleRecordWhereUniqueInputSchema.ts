import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { HistoricalCandleRecordSymbolTimeframeTimestampProviderCompoundUniqueInputSchema } from './HistoricalCandleRecordSymbolTimeframeTimestampProviderCompoundUniqueInputSchema';
import { HistoricalCandleRecordWhereInputSchema } from './HistoricalCandleRecordWhereInputSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';
import { FloatFilterSchema } from './FloatFilterSchema';

export const HistoricalCandleRecordWhereUniqueInputSchema: z.ZodType<Prisma.HistoricalCandleRecordWhereUniqueInput> = z.union([
  z.object({
    id: z.number().int(),
    symbol_timeframe_timestamp_provider: z.lazy(() => HistoricalCandleRecordSymbolTimeframeTimestampProviderCompoundUniqueInputSchema)
  }),
  z.object({
    id: z.number().int(),
  }),
  z.object({
    symbol_timeframe_timestamp_provider: z.lazy(() => HistoricalCandleRecordSymbolTimeframeTimestampProviderCompoundUniqueInputSchema),
  }),
])
.and(z.object({
  id: z.number().int().optional(),
  symbol_timeframe_timestamp_provider: z.lazy(() => HistoricalCandleRecordSymbolTimeframeTimestampProviderCompoundUniqueInputSchema).optional(),
  AND: z.union([ z.lazy(() => HistoricalCandleRecordWhereInputSchema),z.lazy(() => HistoricalCandleRecordWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => HistoricalCandleRecordWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => HistoricalCandleRecordWhereInputSchema),z.lazy(() => HistoricalCandleRecordWhereInputSchema).array() ]).optional(),
  instrumentId: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  symbol: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  timeframe: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  timestamp: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  open: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
  high: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
  low: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
  close: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
  volume: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
  currency: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  provider: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  classification: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  retrievedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
}).strict()) as z.ZodType<Prisma.HistoricalCandleRecordWhereUniqueInput>;

export default HistoricalCandleRecordWhereUniqueInputSchema;
