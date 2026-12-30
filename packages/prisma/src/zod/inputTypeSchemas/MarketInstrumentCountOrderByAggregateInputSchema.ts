import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const MarketInstrumentCountOrderByAggregateInputSchema: z.ZodType<Prisma.MarketInstrumentCountOrderByAggregateInput> = z.object({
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
  updatedAt: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.MarketInstrumentCountOrderByAggregateInput>;

export default MarketInstrumentCountOrderByAggregateInputSchema;
