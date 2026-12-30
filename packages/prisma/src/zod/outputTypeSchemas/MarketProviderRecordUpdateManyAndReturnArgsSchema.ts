import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketProviderRecordUpdateManyMutationInputSchema } from '../inputTypeSchemas/MarketProviderRecordUpdateManyMutationInputSchema'
import { MarketProviderRecordUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/MarketProviderRecordUncheckedUpdateManyInputSchema'
import { MarketProviderRecordWhereInputSchema } from '../inputTypeSchemas/MarketProviderRecordWhereInputSchema'

export const MarketProviderRecordUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.MarketProviderRecordUpdateManyAndReturnArgs> = z.object({
  data: z.union([ MarketProviderRecordUpdateManyMutationInputSchema,MarketProviderRecordUncheckedUpdateManyInputSchema ]),
  where: MarketProviderRecordWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketProviderRecordUpdateManyAndReturnArgs>;

export default MarketProviderRecordUpdateManyAndReturnArgsSchema;
