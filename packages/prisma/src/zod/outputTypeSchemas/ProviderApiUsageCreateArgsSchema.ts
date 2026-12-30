import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderApiUsageCreateInputSchema } from '../inputTypeSchemas/ProviderApiUsageCreateInputSchema'
import { ProviderApiUsageUncheckedCreateInputSchema } from '../inputTypeSchemas/ProviderApiUsageUncheckedCreateInputSchema'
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

export const ProviderApiUsageCreateArgsSchema: z.ZodType<Prisma.ProviderApiUsageCreateArgs> = z.object({
  select: ProviderApiUsageSelectSchema.optional(),
  data: z.union([ ProviderApiUsageCreateInputSchema,ProviderApiUsageUncheckedCreateInputSchema ]),
}).strict() as z.ZodType<Prisma.ProviderApiUsageCreateArgs>;

export default ProviderApiUsageCreateArgsSchema;
