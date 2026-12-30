import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { MarketQuoteRecordWhereInputSchema } from './MarketQuoteRecordWhereInputSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { FloatFilterSchema } from './FloatFilterSchema';
import { FloatNullableFilterSchema } from './FloatNullableFilterSchema';
import { DateTimeNullableFilterSchema } from './DateTimeNullableFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';
import { IntFilterSchema } from './IntFilterSchema';

export const MarketQuoteRecordWhereUniqueInputSchema: z.ZodType<Prisma.MarketQuoteRecordWhereUniqueInput> = z.object({
  id: z.number().int()
})
.and(z.object({
  id: z.number().int().optional(),
  AND: z.union([ z.lazy(() => MarketQuoteRecordWhereInputSchema),z.lazy(() => MarketQuoteRecordWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => MarketQuoteRecordWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => MarketQuoteRecordWhereInputSchema),z.lazy(() => MarketQuoteRecordWhereInputSchema).array() ]).optional(),
  instrumentId: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  symbol: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  assetClass: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  exchange: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  price: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
  currency: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  volume: z.union([ z.lazy(() => FloatNullableFilterSchema),z.number() ]).optional().nullable(),
  marketCap: z.union([ z.lazy(() => FloatNullableFilterSchema),z.number() ]).optional().nullable(),
  eventTimestamp: z.union([ z.lazy(() => DateTimeNullableFilterSchema),z.coerce.date() ]).optional().nullable(),
  retrievedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  provider: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  dataSource: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  classification: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  validationStatus: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  qualityScore: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  issuesJson: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
}).strict()) as z.ZodType<Prisma.MarketQuoteRecordWhereUniqueInput>;

export default MarketQuoteRecordWhereUniqueInputSchema;
