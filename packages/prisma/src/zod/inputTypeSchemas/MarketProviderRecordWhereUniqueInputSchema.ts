import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { MarketProviderRecordWhereInputSchema } from './MarketProviderRecordWhereInputSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { BoolFilterSchema } from './BoolFilterSchema';
import { IntNullableFilterSchema } from './IntNullableFilterSchema';
import { IntFilterSchema } from './IntFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const MarketProviderRecordWhereUniqueInputSchema: z.ZodType<Prisma.MarketProviderRecordWhereUniqueInput> = z.object({
  providerId: z.string()
})
.and(z.object({
  providerId: z.string().optional(),
  AND: z.union([ z.lazy(() => MarketProviderRecordWhereInputSchema),z.lazy(() => MarketProviderRecordWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => MarketProviderRecordWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => MarketProviderRecordWhereInputSchema),z.lazy(() => MarketProviderRecordWhereInputSchema).array() ]).optional(),
  displayName: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  tier: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  enabled: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  configured: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  minuteQuotaLimit: z.union([ z.lazy(() => IntNullableFilterSchema),z.number().int() ]).optional().nullable(),
  dailyQuotaLimit: z.union([ z.lazy(() => IntNullableFilterSchema),z.number().int() ]).optional().nullable(),
  monthlyQuotaLimit: z.union([ z.lazy(() => IntNullableFilterSchema),z.number().int() ]).optional().nullable(),
  priority: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  updatedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
}).strict()) as z.ZodType<Prisma.MarketProviderRecordWhereUniqueInput>;

export default MarketProviderRecordWhereUniqueInputSchema;
