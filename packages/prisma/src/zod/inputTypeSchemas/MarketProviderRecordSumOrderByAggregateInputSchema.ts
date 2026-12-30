import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const MarketProviderRecordSumOrderByAggregateInputSchema: z.ZodType<Prisma.MarketProviderRecordSumOrderByAggregateInput> = z.object({
  minuteQuotaLimit: z.lazy(() => SortOrderSchema).optional(),
  dailyQuotaLimit: z.lazy(() => SortOrderSchema).optional(),
  monthlyQuotaLimit: z.lazy(() => SortOrderSchema).optional(),
  priority: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.MarketProviderRecordSumOrderByAggregateInput>;

export default MarketProviderRecordSumOrderByAggregateInputSchema;
