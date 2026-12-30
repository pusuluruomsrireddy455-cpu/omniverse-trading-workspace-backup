import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderHealthLogCreateManyInputSchema } from '../inputTypeSchemas/ProviderHealthLogCreateManyInputSchema'

export const ProviderHealthLogCreateManyArgsSchema: z.ZodType<Prisma.ProviderHealthLogCreateManyArgs> = z.object({
  data: z.union([ ProviderHealthLogCreateManyInputSchema,ProviderHealthLogCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.ProviderHealthLogCreateManyArgs>;

export default ProviderHealthLogCreateManyArgsSchema;
