import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperOrderCreateManyInputSchema } from '../inputTypeSchemas/PaperOrderCreateManyInputSchema'

export const PaperOrderCreateManyArgsSchema: z.ZodType<Prisma.PaperOrderCreateManyArgs> = z.object({
  data: z.union([ PaperOrderCreateManyInputSchema,PaperOrderCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.PaperOrderCreateManyArgs>;

export default PaperOrderCreateManyArgsSchema;
