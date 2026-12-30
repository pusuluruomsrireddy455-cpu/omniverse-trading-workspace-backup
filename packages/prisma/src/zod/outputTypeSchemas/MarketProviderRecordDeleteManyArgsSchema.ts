import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketProviderRecordWhereInputSchema } from '../inputTypeSchemas/MarketProviderRecordWhereInputSchema'

export const MarketProviderRecordDeleteManyArgsSchema: z.ZodType<Prisma.MarketProviderRecordDeleteManyArgs> = z.object({
  where: MarketProviderRecordWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketProviderRecordDeleteManyArgs>;

export default MarketProviderRecordDeleteManyArgsSchema;
