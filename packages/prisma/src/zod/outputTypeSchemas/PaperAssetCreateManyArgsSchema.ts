import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperAssetCreateManyInputSchema } from '../inputTypeSchemas/PaperAssetCreateManyInputSchema'

export const PaperAssetCreateManyArgsSchema: z.ZodType<Prisma.PaperAssetCreateManyArgs> = z.object({
  data: z.union([ PaperAssetCreateManyInputSchema,PaperAssetCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.PaperAssetCreateManyArgs>;

export default PaperAssetCreateManyArgsSchema;
