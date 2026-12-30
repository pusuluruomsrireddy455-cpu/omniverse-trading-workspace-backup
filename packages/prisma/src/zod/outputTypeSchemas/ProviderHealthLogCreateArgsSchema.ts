import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderHealthLogCreateInputSchema } from '../inputTypeSchemas/ProviderHealthLogCreateInputSchema'
import { ProviderHealthLogUncheckedCreateInputSchema } from '../inputTypeSchemas/ProviderHealthLogUncheckedCreateInputSchema'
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

export const ProviderHealthLogCreateArgsSchema: z.ZodType<Prisma.ProviderHealthLogCreateArgs> = z.object({
  select: ProviderHealthLogSelectSchema.optional(),
  data: z.union([ ProviderHealthLogCreateInputSchema,ProviderHealthLogUncheckedCreateInputSchema ]),
}).strict() as z.ZodType<Prisma.ProviderHealthLogCreateArgs>;

export default ProviderHealthLogCreateArgsSchema;
