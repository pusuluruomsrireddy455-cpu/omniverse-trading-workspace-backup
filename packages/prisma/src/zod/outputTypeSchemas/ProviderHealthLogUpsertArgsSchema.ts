import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderHealthLogWhereUniqueInputSchema } from '../inputTypeSchemas/ProviderHealthLogWhereUniqueInputSchema'
import { ProviderHealthLogCreateInputSchema } from '../inputTypeSchemas/ProviderHealthLogCreateInputSchema'
import { ProviderHealthLogUncheckedCreateInputSchema } from '../inputTypeSchemas/ProviderHealthLogUncheckedCreateInputSchema'
import { ProviderHealthLogUpdateInputSchema } from '../inputTypeSchemas/ProviderHealthLogUpdateInputSchema'
import { ProviderHealthLogUncheckedUpdateInputSchema } from '../inputTypeSchemas/ProviderHealthLogUncheckedUpdateInputSchema'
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

export const ProviderHealthLogUpsertArgsSchema: z.ZodType<Prisma.ProviderHealthLogUpsertArgs> = z.object({
  select: ProviderHealthLogSelectSchema.optional(),
  where: ProviderHealthLogWhereUniqueInputSchema,
  create: z.union([ ProviderHealthLogCreateInputSchema,ProviderHealthLogUncheckedCreateInputSchema ]),
  update: z.union([ ProviderHealthLogUpdateInputSchema,ProviderHealthLogUncheckedUpdateInputSchema ]),
}).strict() as z.ZodType<Prisma.ProviderHealthLogUpsertArgs>;

export default ProviderHealthLogUpsertArgsSchema;
