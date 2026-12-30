import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderApiUsageWhereUniqueInputSchema } from '../inputTypeSchemas/ProviderApiUsageWhereUniqueInputSchema'
import { ProviderApiUsageCreateInputSchema } from '../inputTypeSchemas/ProviderApiUsageCreateInputSchema'
import { ProviderApiUsageUncheckedCreateInputSchema } from '../inputTypeSchemas/ProviderApiUsageUncheckedCreateInputSchema'
import { ProviderApiUsageUpdateInputSchema } from '../inputTypeSchemas/ProviderApiUsageUpdateInputSchema'
import { ProviderApiUsageUncheckedUpdateInputSchema } from '../inputTypeSchemas/ProviderApiUsageUncheckedUpdateInputSchema'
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

export const ProviderApiUsageUpsertArgsSchema: z.ZodType<Prisma.ProviderApiUsageUpsertArgs> = z.object({
  select: ProviderApiUsageSelectSchema.optional(),
  where: ProviderApiUsageWhereUniqueInputSchema,
  create: z.union([ ProviderApiUsageCreateInputSchema,ProviderApiUsageUncheckedCreateInputSchema ]),
  update: z.union([ ProviderApiUsageUpdateInputSchema,ProviderApiUsageUncheckedUpdateInputSchema ]),
}).strict() as z.ZodType<Prisma.ProviderApiUsageUpsertArgs>;

export default ProviderApiUsageUpsertArgsSchema;
