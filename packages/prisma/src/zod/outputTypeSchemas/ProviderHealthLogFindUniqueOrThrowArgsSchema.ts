import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderHealthLogWhereUniqueInputSchema } from '../inputTypeSchemas/ProviderHealthLogWhereUniqueInputSchema'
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

export const ProviderHealthLogFindUniqueOrThrowArgsSchema: z.ZodType<Prisma.ProviderHealthLogFindUniqueOrThrowArgs> = z.object({
  select: ProviderHealthLogSelectSchema.optional(),
  where: ProviderHealthLogWhereUniqueInputSchema,
}).strict() as z.ZodType<Prisma.ProviderHealthLogFindUniqueOrThrowArgs>;

export default ProviderHealthLogFindUniqueOrThrowArgsSchema;
