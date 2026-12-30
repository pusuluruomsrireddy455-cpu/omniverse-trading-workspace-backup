import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderHealthLogCreateManyInputSchema } from '../inputTypeSchemas/ProviderHealthLogCreateManyInputSchema'

export const ProviderHealthLogCreateManyAndReturnArgsSchema: z.ZodType<Prisma.ProviderHealthLogCreateManyAndReturnArgs> = z.object({
  data: z.union([ ProviderHealthLogCreateManyInputSchema,ProviderHealthLogCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.ProviderHealthLogCreateManyAndReturnArgs>;

export default ProviderHealthLogCreateManyAndReturnArgsSchema;
