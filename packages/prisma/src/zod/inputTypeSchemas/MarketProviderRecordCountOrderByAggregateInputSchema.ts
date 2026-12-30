import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const MarketProviderRecordCountOrderByAggregateInputSchema: z.ZodType<Prisma.MarketProviderRecordCountOrderByAggregateInput> = z.object({
  providerId: z.lazy(() => SortOrderSchema).optional(),
  displayName: z.lazy(() => SortOrderSchema).optional(),
  tier: z.lazy(() => SortOrderSchema).optional(),
  enabled: z.lazy(() => SortOrderSchema).optional(),
  configured: z.lazy(() => SortOrderSchema).optional(),
  minuteQuotaLimit: z.lazy(() => SortOrderSchema).optional(),
  dailyQuotaLimit: z.lazy(() => SortOrderSchema).optional(),
  monthlyQuotaLimit: z.lazy(() => SortOrderSchema).optional(),
  priority: z.lazy(() => SortOrderSchema).optional(),
  updatedAt: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.MarketProviderRecordCountOrderByAggregateInput>;

export default MarketProviderRecordCountOrderByAggregateInputSchema;
