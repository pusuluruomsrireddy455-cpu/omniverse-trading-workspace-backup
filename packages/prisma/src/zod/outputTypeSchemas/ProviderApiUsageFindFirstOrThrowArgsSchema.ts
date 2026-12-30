import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderApiUsageWhereInputSchema } from '../inputTypeSchemas/ProviderApiUsageWhereInputSchema'
import { ProviderApiUsageOrderByWithRelationInputSchema } from '../inputTypeSchemas/ProviderApiUsageOrderByWithRelationInputSchema'
import { ProviderApiUsageWhereUniqueInputSchema } from '../inputTypeSchemas/ProviderApiUsageWhereUniqueInputSchema'
import { ProviderApiUsageScalarFieldEnumSchema } from '../inputTypeSchemas/ProviderApiUsageScalarFieldEnumSchema'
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

export const ProviderApiUsageFindFirstOrThrowArgsSchema: z.ZodType<Prisma.ProviderApiUsageFindFirstOrThrowArgs> = z.object({
  select: ProviderApiUsageSelectSchema.optional(),
  where: ProviderApiUsageWhereInputSchema.optional(),
  orderBy: z.union([ ProviderApiUsageOrderByWithRelationInputSchema.array(),ProviderApiUsageOrderByWithRelationInputSchema ]).optional(),
  cursor: ProviderApiUsageWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ ProviderApiUsageScalarFieldEnumSchema,ProviderApiUsageScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.ProviderApiUsageFindFirstOrThrowArgs>;

export default ProviderApiUsageFindFirstOrThrowArgsSchema;
