import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperOrderUpdateInputSchema } from '../inputTypeSchemas/PaperOrderUpdateInputSchema'
import { PaperOrderUncheckedUpdateInputSchema } from '../inputTypeSchemas/PaperOrderUncheckedUpdateInputSchema'
import { PaperOrderWhereUniqueInputSchema } from '../inputTypeSchemas/PaperOrderWhereUniqueInputSchema'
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

export const PaperOrderUpdateArgsSchema: z.ZodType<Prisma.PaperOrderUpdateArgs> = z.object({
  select: PaperOrderSelectSchema.optional(),
  data: z.union([ PaperOrderUpdateInputSchema,PaperOrderUncheckedUpdateInputSchema ]),
  where: PaperOrderWhereUniqueInputSchema,
}).strict() as z.ZodType<Prisma.PaperOrderUpdateArgs>;

export default PaperOrderUpdateArgsSchema;
