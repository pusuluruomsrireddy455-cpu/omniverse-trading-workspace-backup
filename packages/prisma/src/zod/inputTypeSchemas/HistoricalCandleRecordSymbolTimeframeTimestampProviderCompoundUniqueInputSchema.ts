import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const HistoricalCandleRecordSymbolTimeframeTimestampProviderCompoundUniqueInputSchema: z.ZodType<Prisma.HistoricalCandleRecordSymbolTimeframeTimestampProviderCompoundUniqueInput> = z.object({
  symbol: z.string(),
  timeframe: z.string(),
  timestamp: z.coerce.date(),
  provider: z.string()
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordSymbolTimeframeTimestampProviderCompoundUniqueInput>;

export default HistoricalCandleRecordSymbolTimeframeTimestampProviderCompoundUniqueInputSchema;
