import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperOrderWhereInputSchema } from '../inputTypeSchemas/PaperOrderWhereInputSchema'
import { PaperOrderOrderByWithRelationInputSchema } from '../inputTypeSchemas/PaperOrderOrderByWithRelationInputSchema'
import { PaperOrderWhereUniqueInputSchema } from '../inputTypeSchemas/PaperOrderWhereUniqueInputSchema'
import { PaperOrderScalarFieldEnumSchema } from '../inputTypeSchemas/PaperOrderScalarFieldEnumSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const PaperOrderSelectSchema: z.ZodType<Prisma.PaperOrderSelect> = z.object({
  id: z.boolean().optional(),
  type: z.boolean().optional(),
  symbol: z.boolean().optional(),
  side: z.boolean().optional(),
  quantity: z.boolean().optional(),
  price: z.boolean().optional(),
  filledPrice: z.boolean().optional(),
  lastTradeTimestamp: z.boolean().optional(),
  status: z.boolean().optional(),
  fee: z.boolean().optional(),
  createdAt: z.boolean().optional(),
}).strict()

export const PaperOrderFindFirstOrThrowArgsSchema: z.ZodType<Prisma.PaperOrderFindFirstOrThrowArgs> = z.object({
  select: PaperOrderSelectSchema.optional(),
  where: PaperOrderWhereInputSchema.optional(),
  orderBy: z.union([ PaperOrderOrderByWithRelationInputSchema.array(),PaperOrderOrderByWithRelationInputSchema ]).optional(),
  cursor: PaperOrderWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ PaperOrderScalarFieldEnumSchema,PaperOrderScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.PaperOrderFindFirstOrThrowArgs>;

export default PaperOrderFindFirstOrThrowArgsSchema;
