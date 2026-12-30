import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const MarketInstrumentSumOrderByAggregateInputSchema: z.ZodType<Prisma.MarketInstrumentSumOrderByAggregateInput> = z.object({
  tickSize: z.lazy(() => SortOrderSchema).optional(),
  minQty: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.MarketInstrumentSumOrderByAggregateInput>;

export default MarketInstrumentSumOrderByAggregateInputSchema;
