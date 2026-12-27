import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperOrderCreateInputSchema } from '../inputTypeSchemas/PaperOrderCreateInputSchema'
import { PaperOrderUncheckedCreateInputSchema } from '../inputTypeSchemas/PaperOrderUncheckedCreateInputSchema'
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

export const PaperOrderCreateArgsSchema: z.ZodType<Prisma.PaperOrderCreateArgs> = z.object({
  select: PaperOrderSelectSchema.optional(),
  data: z.union([ PaperOrderCreateInputSchema,PaperOrderUncheckedCreateInputSchema ]),
}).strict() as z.ZodType<Prisma.PaperOrderCreateArgs>;

export default PaperOrderCreateArgsSchema;
