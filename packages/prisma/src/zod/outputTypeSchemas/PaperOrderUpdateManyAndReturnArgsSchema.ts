import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperOrderUpdateManyMutationInputSchema } from '../inputTypeSchemas/PaperOrderUpdateManyMutationInputSchema'
import { PaperOrderUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/PaperOrderUncheckedUpdateManyInputSchema'
import { PaperOrderWhereInputSchema } from '../inputTypeSchemas/PaperOrderWhereInputSchema'

export const PaperOrderUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.PaperOrderUpdateManyAndReturnArgs> = z.object({
  data: z.union([ PaperOrderUpdateManyMutationInputSchema,PaperOrderUncheckedUpdateManyInputSchema ]),
  where: PaperOrderWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.PaperOrderUpdateManyAndReturnArgs>;

export default PaperOrderUpdateManyAndReturnArgsSchema;
