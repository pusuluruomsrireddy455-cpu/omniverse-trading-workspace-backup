import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderHealthLogWhereInputSchema } from '../inputTypeSchemas/ProviderHealthLogWhereInputSchema'

export const ProviderHealthLogDeleteManyArgsSchema: z.ZodType<Prisma.ProviderHealthLogDeleteManyArgs> = z.object({
  where: ProviderHealthLogWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.ProviderHealthLogDeleteManyArgs>;

export default ProviderHealthLogDeleteManyArgsSchema;
