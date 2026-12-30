import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { MarketInstrumentCountOrderByAggregateInputSchema } from './MarketInstrumentCountOrderByAggregateInputSchema';
import { MarketInstrumentAvgOrderByAggregateInputSchema } from './MarketInstrumentAvgOrderByAggregateInputSchema';
import { MarketInstrumentMaxOrderByAggregateInputSchema } from './MarketInstrumentMaxOrderByAggregateInputSchema';
import { MarketInstrumentMinOrderByAggregateInputSchema } from './MarketInstrumentMinOrderByAggregateInputSchema';
import { MarketInstrumentSumOrderByAggregateInputSchema } from './MarketInstrumentSumOrderByAggregateInputSchema';

export const MarketInstrumentOrderByWithAggregationInputSchema: z.ZodType<Prisma.MarketInstrumentOrderByWithAggregationInput> = z.object({
  instrumentId: z.lazy(() => SortOrderSchema).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  displayName: z.lazy(() => SortOrderSchema).optional(),
  assetClass: z.lazy(() => SortOrderSchema).optional(),
  exchange: z.lazy(() => SortOrderSchema).optional(),
  currency: z.lazy(() => SortOrderSchema).optional(),
  baseCurrency: z.lazy(() => SortOrderSchema).optional(),
  providerSymbol: z.lazy(() => SortOrderSchema).optional(),
  tickSize: z.lazy(() => SortOrderSchema).optional(),
  minQty: z.lazy(() => SortOrderSchema).optional(),
  tradable: z.lazy(() => SortOrderSchema).optional(),
  timezone: z.lazy(() => SortOrderSchema).optional(),
  createdAt: z.lazy(() => SortOrderSchema).optional(),
  updatedAt: z.lazy(() => SortOrderSchema).optional(),
  _count: z.lazy(() => MarketInstrumentCountOrderByAggregateInputSchema).optional(),
  _avg: z.lazy(() => MarketInstrumentAvgOrderByAggregateInputSchema).optional(),
  _max: z.lazy(() => MarketInstrumentMaxOrderByAggregateInputSchema).optional(),
  _min: z.lazy(() => MarketInstrumentMinOrderByAggregateInputSchema).optional(),
  _sum: z.lazy(() => MarketInstrumentSumOrderByAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.MarketInstrumentOrderByWithAggregationInput>;

export default MarketInstrumentOrderByWithAggregationInputSchema;
