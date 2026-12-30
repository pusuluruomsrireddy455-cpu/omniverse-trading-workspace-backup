import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderApiUsageCreateManyInputSchema } from '../inputTypeSchemas/ProviderApiUsageCreateManyInputSchema'

export const ProviderApiUsageCreateManyAndReturnArgsSchema: z.ZodType<Prisma.ProviderApiUsageCreateManyAndReturnArgs> = z.object({
  data: z.union([ ProviderApiUsageCreateManyInputSchema,ProviderApiUsageCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.ProviderApiUsageCreateManyAndReturnArgs>;

export default ProviderApiUsageCreateManyAndReturnArgsSchema;
