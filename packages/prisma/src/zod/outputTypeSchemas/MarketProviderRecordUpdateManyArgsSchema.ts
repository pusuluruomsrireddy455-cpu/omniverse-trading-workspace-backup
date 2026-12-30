import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketProviderRecordUpdateManyMutationInputSchema } from '../inputTypeSchemas/MarketProviderRecordUpdateManyMutationInputSchema'
import { MarketProviderRecordUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/MarketProviderRecordUncheckedUpdateManyInputSchema'
import { MarketProviderRecordWhereInputSchema } from '../inputTypeSchemas/MarketProviderRecordWhereInputSchema'

export const MarketProviderRecordUpdateManyArgsSchema: z.ZodType<Prisma.MarketProviderRecordUpdateManyArgs> = z.object({
  data: z.union([ MarketProviderRecordUpdateManyMutationInputSchema,MarketProviderRecordUncheckedUpdateManyInputSchema ]),
  where: MarketProviderRecordWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketProviderRecordUpdateManyArgs>;

export default MarketProviderRecordUpdateManyArgsSchema;
