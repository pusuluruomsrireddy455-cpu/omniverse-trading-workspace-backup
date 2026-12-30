import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { StringFilterSchema } from './StringFilterSchema';
import { BoolFilterSchema } from './BoolFilterSchema';
import { IntNullableFilterSchema } from './IntNullableFilterSchema';
import { IntFilterSchema } from './IntFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const MarketProviderRecordWhereInputSchema: z.ZodType<Prisma.MarketProviderRecordWhereInput> = z.object({
  AND: z.union([ z.lazy(() => MarketProviderRecordWhereInputSchema),z.lazy(() => MarketProviderRecordWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => MarketProviderRecordWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => MarketProviderRecordWhereInputSchema),z.lazy(() => MarketProviderRecordWhereInputSchema).array() ]).optional(),
  providerId: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  displayName: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  tier: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  enabled: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  configured: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  minuteQuotaLimit: z.union([ z.lazy(() => IntNullableFilterSchema),z.number() ]).optional().nullable(),
  dailyQuotaLimit: z.union([ z.lazy(() => IntNullableFilterSchema),z.number() ]).optional().nullable(),
  monthlyQuotaLimit: z.union([ z.lazy(() => IntNullableFilterSchema),z.number() ]).optional().nullable(),
  priority: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  updatedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
}).strict() as z.ZodType<Prisma.MarketProviderRecordWhereInput>;

export default MarketProviderRecordWhereInputSchema;
