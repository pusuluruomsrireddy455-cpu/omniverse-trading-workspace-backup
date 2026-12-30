import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderHealthLogUpdateManyMutationInputSchema } from '../inputTypeSchemas/ProviderHealthLogUpdateManyMutationInputSchema'
import { ProviderHealthLogUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/ProviderHealthLogUncheckedUpdateManyInputSchema'
import { ProviderHealthLogWhereInputSchema } from '../inputTypeSchemas/ProviderHealthLogWhereInputSchema'

export const ProviderHealthLogUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.ProviderHealthLogUpdateManyAndReturnArgs> = z.object({
  data: z.union([ ProviderHealthLogUpdateManyMutationInputSchema,ProviderHealthLogUncheckedUpdateManyInputSchema ]),
  where: ProviderHealthLogWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.ProviderHealthLogUpdateManyAndReturnArgs>;

export default ProviderHealthLogUpdateManyAndReturnArgsSchema;
