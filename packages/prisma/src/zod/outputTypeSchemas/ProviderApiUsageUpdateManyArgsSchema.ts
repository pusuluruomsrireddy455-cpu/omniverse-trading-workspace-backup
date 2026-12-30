import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderApiUsageUpdateManyMutationInputSchema } from '../inputTypeSchemas/ProviderApiUsageUpdateManyMutationInputSchema'
import { ProviderApiUsageUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/ProviderApiUsageUncheckedUpdateManyInputSchema'
import { ProviderApiUsageWhereInputSchema } from '../inputTypeSchemas/ProviderApiUsageWhereInputSchema'

export const ProviderApiUsageUpdateManyArgsSchema: z.ZodType<Prisma.ProviderApiUsageUpdateManyArgs> = z.object({
  data: z.union([ ProviderApiUsageUpdateManyMutationInputSchema,ProviderApiUsageUncheckedUpdateManyInputSchema ]),
  where: ProviderApiUsageWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.ProviderApiUsageUpdateManyArgs>;

export default ProviderApiUsageUpdateManyArgsSchema;
