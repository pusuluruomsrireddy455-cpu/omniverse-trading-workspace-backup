import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderApiUsageUpdateManyMutationInputSchema } from '../inputTypeSchemas/ProviderApiUsageUpdateManyMutationInputSchema'
import { ProviderApiUsageUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/ProviderApiUsageUncheckedUpdateManyInputSchema'
import { ProviderApiUsageWhereInputSchema } from '../inputTypeSchemas/ProviderApiUsageWhereInputSchema'

export const ProviderApiUsageUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.ProviderApiUsageUpdateManyAndReturnArgs> = z.object({
  data: z.union([ ProviderApiUsageUpdateManyMutationInputSchema,ProviderApiUsageUncheckedUpdateManyInputSchema ]),
  where: ProviderApiUsageWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.ProviderApiUsageUpdateManyAndReturnArgs>;

export default ProviderApiUsageUpdateManyAndReturnArgsSchema;
