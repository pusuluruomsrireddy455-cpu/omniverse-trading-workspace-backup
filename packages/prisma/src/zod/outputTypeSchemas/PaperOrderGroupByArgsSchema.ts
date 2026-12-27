import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperOrderWhereInputSchema } from '../inputTypeSchemas/PaperOrderWhereInputSchema'
import { PaperOrderOrderByWithAggregationInputSchema } from '../inputTypeSchemas/PaperOrderOrderByWithAggregationInputSchema'
import { PaperOrderScalarFieldEnumSchema } from '../inputTypeSchemas/PaperOrderScalarFieldEnumSchema'
import { PaperOrderScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/PaperOrderScalarWhereWithAggregatesInputSchema'

export const PaperOrderGroupByArgsSchema: z.ZodType<Prisma.PaperOrderGroupByArgs> = z.object({
  where: PaperOrderWhereInputSchema.optional(),
  orderBy: z.union([ PaperOrderOrderByWithAggregationInputSchema.array(),PaperOrderOrderByWithAggregationInputSchema ]).optional(),
  by: PaperOrderScalarFieldEnumSchema.array(),
  having: PaperOrderScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.PaperOrderGroupByArgs>;

export default PaperOrderGroupByArgsSchema;
