import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const MarketProviderRecordAvgOrderByAggregateInputSchema: z.ZodType<Prisma.MarketProviderRecordAvgOrderByAggregateInput> = z.object({
  minuteQuotaLimit: z.lazy(() => SortOrderSchema).optional(),
  dailyQuotaLimit: z.lazy(() => SortOrderSchema).optional(),
  monthlyQuotaLimit: z.lazy(() => SortOrderSchema).optional(),
  priority: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.MarketProviderRecordAvgOrderByAggregateInput>;

export default MarketProviderRecordAvgOrderByAggregateInputSchema;
