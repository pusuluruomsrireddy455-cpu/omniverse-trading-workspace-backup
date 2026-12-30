import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ProviderApiUsageProviderIdPeriodTypePeriodKeyCompoundUniqueInputSchema } from './ProviderApiUsageProviderIdPeriodTypePeriodKeyCompoundUniqueInputSchema';
import { ProviderApiUsageWhereInputSchema } from './ProviderApiUsageWhereInputSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { IntFilterSchema } from './IntFilterSchema';
import { IntNullableFilterSchema } from './IntNullableFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const ProviderApiUsageWhereUniqueInputSchema: z.ZodType<Prisma.ProviderApiUsageWhereUniqueInput> = z.union([
  z.object({
    id: z.number().int(),
    providerId_periodType_periodKey: z.lazy(() => ProviderApiUsageProviderIdPeriodTypePeriodKeyCompoundUniqueInputSchema)
  }),
  z.object({
    id: z.number().int(),
  }),
  z.object({
    providerId_periodType_periodKey: z.lazy(() => ProviderApiUsageProviderIdPeriodTypePeriodKeyCompoundUniqueInputSchema),
  }),
])
.and(z.object({
  id: z.number().int().optional(),
  providerId_periodType_periodKey: z.lazy(() => ProviderApiUsageProviderIdPeriodTypePeriodKeyCompoundUniqueInputSchema).optional(),
  AND: z.union([ z.lazy(() => ProviderApiUsageWhereInputSchema),z.lazy(() => ProviderApiUsageWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => ProviderApiUsageWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => ProviderApiUsageWhereInputSchema),z.lazy(() => ProviderApiUsageWhereInputSchema).array() ]).optional(),
  providerId: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  periodType: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  periodKey: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  requestCount: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  cachedCount: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  throttledCount: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  errorCount: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  quotaLimit: z.union([ z.lazy(() => IntNullableFilterSchema),z.number().int() ]).optional().nullable(),
  updatedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
}).strict()) as z.ZodType<Prisma.ProviderApiUsageWhereUniqueInput>;

export default ProviderApiUsageWhereUniqueInputSchema;
