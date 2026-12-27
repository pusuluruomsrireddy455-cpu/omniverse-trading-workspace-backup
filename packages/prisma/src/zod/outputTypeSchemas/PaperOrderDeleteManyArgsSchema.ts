import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperOrderWhereInputSchema } from '../inputTypeSchemas/PaperOrderWhereInputSchema'

export const PaperOrderDeleteManyArgsSchema: z.ZodType<Prisma.PaperOrderDeleteManyArgs> = z.object({
  where: PaperOrderWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.PaperOrderDeleteManyArgs>;

export default PaperOrderDeleteManyArgsSchema;
