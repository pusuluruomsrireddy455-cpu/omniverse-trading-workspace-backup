import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperAssetCreateManyInputSchema } from '../inputTypeSchemas/PaperAssetCreateManyInputSchema'

export const PaperAssetCreateManyAndReturnArgsSchema: z.ZodType<Prisma.PaperAssetCreateManyAndReturnArgs> = z.object({
  data: z.union([ PaperAssetCreateManyInputSchema,PaperAssetCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.PaperAssetCreateManyAndReturnArgs>;

export default PaperAssetCreateManyAndReturnArgsSchema;
