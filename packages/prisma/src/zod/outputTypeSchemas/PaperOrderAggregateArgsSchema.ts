import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperOrderWhereInputSchema } from '../inputTypeSchemas/PaperOrderWhereInputSchema'
import { PaperOrderOrderByWithRelationInputSchema } from '../inputTypeSchemas/PaperOrderOrderByWithRelationInputSchema'
import { PaperOrderWhereUniqueInputSchema } from '../inputTypeSchemas/PaperOrderWhereUniqueInputSchema'

export const PaperOrderAggregateArgsSchema: z.ZodType<Prisma.PaperOrderAggregateArgs> = z.object({
  where: PaperOrderWhereInputSchema.optional(),
  orderBy: z.union([ PaperOrderOrderByWithRelationInputSchema.array(),PaperOrderOrderByWithRelationInputSchema ]).optional(),
  cursor: PaperOrderWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.PaperOrderAggregateArgs>;

export default PaperOrderAggregateArgsSchema;
