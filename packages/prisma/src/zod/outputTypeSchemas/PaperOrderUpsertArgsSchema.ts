import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperOrderWhereUniqueInputSchema } from '../inputTypeSchemas/PaperOrderWhereUniqueInputSchema'
import { PaperOrderCreateInputSchema } from '../inputTypeSchemas/PaperOrderCreateInputSchema'
import { PaperOrderUncheckedCreateInputSchema } from '../inputTypeSchemas/PaperOrderUncheckedCreateInputSchema'
import { PaperOrderUpdateInputSchema } from '../inputTypeSchemas/PaperOrderUpdateInputSchema'
import { PaperOrderUncheckedUpdateInputSchema } from '../inputTypeSchemas/PaperOrderUncheckedUpdateInputSchema'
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

export const PaperOrderUpsertArgsSchema: z.ZodType<Prisma.PaperOrderUpsertArgs> = z.object({
  select: PaperOrderSelectSchema.optional(),
  where: PaperOrderWhereUniqueInputSchema,
  create: z.union([ PaperOrderCreateInputSchema,PaperOrderUncheckedCreateInputSchema ]),
  update: z.union([ PaperOrderUpdateInputSchema,PaperOrderUncheckedUpdateInputSchema ]),
}).strict() as z.ZodType<Prisma.PaperOrderUpsertArgs>;

export default PaperOrderUpsertArgsSchema;
