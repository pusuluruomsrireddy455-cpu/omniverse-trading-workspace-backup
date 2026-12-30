import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { MarketInstrumentWhereInputSchema } from './MarketInstrumentWhereInputSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { FloatFilterSchema } from './FloatFilterSchema';
import { BoolFilterSchema } from './BoolFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const MarketInstrumentWhereUniqueInputSchema: z.ZodType<Prisma.MarketInstrumentWhereUniqueInput> = z.union([
  z.object({
    instrumentId: z.string(),
    symbol: z.string()
  }),
  z.object({
    instrumentId: z.string(),
  }),
  z.object({
    symbol: z.string(),
  }),
])
.and(z.object({
  instrumentId: z.string().optional(),
  symbol: z.string().optional(),
  AND: z.union([ z.lazy(() => MarketInstrumentWhereInputSchema),z.lazy(() => MarketInstrumentWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => MarketInstrumentWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => MarketInstrumentWhereInputSchema),z.lazy(() => MarketInstrumentWhereInputSchema).array() ]).optional(),
  displayName: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  assetClass: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  exchange: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  currency: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  baseCurrency: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  providerSymbol: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  tickSize: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
  minQty: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
  tradable: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  timezone: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  createdAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  updatedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
}).strict()) as z.ZodType<Prisma.MarketInstrumentWhereUniqueInput>;

export default MarketInstrumentWhereUniqueInputSchema;
