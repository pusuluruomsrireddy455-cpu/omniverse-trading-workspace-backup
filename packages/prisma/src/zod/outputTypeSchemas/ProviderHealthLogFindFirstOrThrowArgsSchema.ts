import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderHealthLogWhereInputSchema } from '../inputTypeSchemas/ProviderHealthLogWhereInputSchema'
import { ProviderHealthLogOrderByWithRelationInputSchema } from '../inputTypeSchemas/ProviderHealthLogOrderByWithRelationInputSchema'
import { ProviderHealthLogWhereUniqueInputSchema } from '../inputTypeSchemas/ProviderHealthLogWhereUniqueInputSchema'
import { ProviderHealthLogScalarFieldEnumSchema } from '../inputTypeSchemas/ProviderHealthLogScalarFieldEnumSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const ProviderHealthLogSelectSchema: z.ZodType<Prisma.ProviderHealthLogSelect> = z.object({
  id: z.boolean().optional(),
  providerId: z.boolean().optional(),
  status: z.boolean().optional(),
  circuitState: z.boolean().optional(),
  latencyMs: z.boolean().optional(),
  consecutiveFailures: z.boolean().optional(),
  errorClass: z.boolean().optional(),
  message: z.boolean().optional(),
  checkedAt: z.boolean().optional(),
}).strict()

export const ProviderHealthLogFindFirstOrThrowArgsSchema: z.ZodType<Prisma.ProviderHealthLogFindFirstOrThrowArgs> = z.object({
  select: ProviderHealthLogSelectSchema.optional(),
  where: ProviderHealthLogWhereInputSchema.optional(),
  orderBy: z.union([ ProviderHealthLogOrderByWithRelationInputSchema.array(),ProviderHealthLogOrderByWithRelationInputSchema ]).optional(),
  cursor: ProviderHealthLogWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ ProviderHealthLogScalarFieldEnumSchema,ProviderHealthLogScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.ProviderHealthLogFindFirstOrThrowArgs>;

export default ProviderHealthLogFindFirstOrThrowArgsSchema;
