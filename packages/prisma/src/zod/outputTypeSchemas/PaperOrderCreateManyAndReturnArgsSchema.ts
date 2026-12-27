import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperOrderCreateManyInputSchema } from '../inputTypeSchemas/PaperOrderCreateManyInputSchema'

export const PaperOrderCreateManyAndReturnArgsSchema: z.ZodType<Prisma.PaperOrderCreateManyAndReturnArgs> = z.object({
  data: z.union([ PaperOrderCreateManyInputSchema,PaperOrderCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.PaperOrderCreateManyAndReturnArgs>;

export default PaperOrderCreateManyAndReturnArgsSchema;
