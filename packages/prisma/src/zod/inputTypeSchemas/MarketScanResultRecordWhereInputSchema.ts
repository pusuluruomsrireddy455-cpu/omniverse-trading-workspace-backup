import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntFilterSchema } from './IntFilterSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { FloatFilterSchema } from './FloatFilterSchema';
import { FloatNullableFilterSchema } from './FloatNullableFilterSchema';
import { StringNullableFilterSchema } from './StringNullableFilterSchema';
import { BoolFilterSchema } from './BoolFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const MarketScanResultRecordWhereInputSchema: z.ZodType<Prisma.MarketScanResultRecordWhereInput> = z.object({
  AND: z.union([ z.lazy(() => MarketScanResultRecordWhereInputSchema),z.lazy(() => MarketScanResultRecordWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => MarketScanResultRecordWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => MarketScanResultRecordWhereInputSchema),z.lazy(() => MarketScanResultRecordWhereInputSchema).array() ]).optional(),
  id: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  scanId: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  symbol: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  assetClass: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  exchange: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  marketStatus: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  price: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
  currency: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  changePct: z.union([ z.lazy(() => FloatNullableFilterSchema),z.number() ]).optional().nullable(),
  volatilityPct: z.union([ z.lazy(() => FloatNullableFilterSchema),z.number() ]).optional().nullable(),
  volumeRatio: z.union([ z.lazy(() => FloatNullableFilterSchema),z.number() ]).optional().nullable(),
  trend: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  unusualVolume: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  provider: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  classification: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  scannedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
}).strict() as z.ZodType<Prisma.MarketScanResultRecordWhereInput>;

export default MarketScanResultRecordWhereInputSchema;
