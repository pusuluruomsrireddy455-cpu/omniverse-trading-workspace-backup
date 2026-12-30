import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const MarketInstrumentAvgOrderByAggregateInputSchema: z.ZodType<Prisma.MarketInstrumentAvgOrderByAggregateInput> = z.object({
  tickSize: z.lazy(() => SortOrderSchema).optional(),
  minQty: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.MarketInstrumentAvgOrderByAggregateInput>;

export default MarketInstrumentAvgOrderByAggregateInputSchema;
