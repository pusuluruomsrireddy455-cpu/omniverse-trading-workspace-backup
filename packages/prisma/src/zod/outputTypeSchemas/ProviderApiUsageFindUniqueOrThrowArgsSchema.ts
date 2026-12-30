import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderApiUsageWhereUniqueInputSchema } from '../inputTypeSchemas/ProviderApiUsageWhereUniqueInputSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const ProviderApiUsageSelectSchema: z.ZodType<Prisma.ProviderApiUsageSelect> = z.object({
  id: z.boolean().optional(),
  providerId: z.boolean().optional(),
  periodType: z.boolean().optional(),
  periodKey: z.boolean().optional(),
  requestCount: z.boolean().optional(),
  cachedCount: z.boolean().optional(),
  throttledCount: z.boolean().optional(),
  errorCount: z.boolean().optional(),
  quotaLimit: z.boolean().optional(),
  updatedAt: z.boolean().optional(),
}).strict()

export const ProviderApiUsageFindUniqueOrThrowArgsSchema: z.ZodType<Prisma.ProviderApiUsageFindUniqueOrThrowArgs> = z.object({
  select: ProviderApiUsageSelectSchema.optional(),
  where: ProviderApiUsageWhereUniqueInputSchema,
}).strict() as z.ZodType<Prisma.ProviderApiUsageFindUniqueOrThrowArgs>;

export default ProviderApiUsageFindUniqueOrThrowArgsSchema;
