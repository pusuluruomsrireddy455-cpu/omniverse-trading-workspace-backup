import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderApiUsageWhereInputSchema } from '../inputTypeSchemas/ProviderApiUsageWhereInputSchema'

export const ProviderApiUsageDeleteManyArgsSchema: z.ZodType<Prisma.ProviderApiUsageDeleteManyArgs> = z.object({
  where: ProviderApiUsageWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.ProviderApiUsageDeleteManyArgs>;

export default ProviderApiUsageDeleteManyArgsSchema;
