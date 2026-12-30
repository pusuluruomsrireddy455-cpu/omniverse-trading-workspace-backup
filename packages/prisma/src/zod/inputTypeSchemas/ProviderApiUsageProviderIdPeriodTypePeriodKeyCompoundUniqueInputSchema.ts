import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const ProviderApiUsageProviderIdPeriodTypePeriodKeyCompoundUniqueInputSchema: z.ZodType<Prisma.ProviderApiUsageProviderIdPeriodTypePeriodKeyCompoundUniqueInput> = z.object({
  providerId: z.string(),
  periodType: z.string(),
  periodKey: z.string()
}).strict() as z.ZodType<Prisma.ProviderApiUsageProviderIdPeriodTypePeriodKeyCompoundUniqueInput>;

export default ProviderApiUsageProviderIdPeriodTypePeriodKeyCompoundUniqueInputSchema;
