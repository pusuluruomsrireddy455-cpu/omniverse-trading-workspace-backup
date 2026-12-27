import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperAssetUpdateManyMutationInputSchema } from '../inputTypeSchemas/PaperAssetUpdateManyMutationInputSchema'
import { PaperAssetUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/PaperAssetUncheckedUpdateManyInputSchema'
import { PaperAssetWhereInputSchema } from '../inputTypeSchemas/PaperAssetWhereInputSchema'

export const PaperAssetUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.PaperAssetUpdateManyAndReturnArgs> = z.object({
  data: z.union([ PaperAssetUpdateManyMutationInputSchema,PaperAssetUncheckedUpdateManyInputSchema ]),
  where: PaperAssetWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.PaperAssetUpdateManyAndReturnArgs>;

export default PaperAssetUpdateManyAndReturnArgsSchema;
