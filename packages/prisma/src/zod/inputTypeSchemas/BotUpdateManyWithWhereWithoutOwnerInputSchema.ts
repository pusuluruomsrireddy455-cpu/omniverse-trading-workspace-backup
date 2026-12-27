import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotScalarWhereInputSchema } from './BotScalarWhereInputSchema';
import { BotUpdateManyMutationInputSchema } from './BotUpdateManyMutationInputSchema';
import { BotUncheckedUpdateManyWithoutOwnerInputSchema } from './BotUncheckedUpdateManyWithoutOwnerInputSchema';

export const BotUpdateManyWithWhereWithoutOwnerInputSchema: z.ZodType<Prisma.BotUpdateManyWithWhereWithoutOwnerInput> = z.object({
  where: z.lazy(() => BotScalarWhereInputSchema),
  data: z.union([ z.lazy(() => BotUpdateManyMutationInputSchema),z.lazy(() => BotUncheckedUpdateManyWithoutOwnerInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotUpdateManyWithWhereWithoutOwnerInput>;

export default BotUpdateManyWithWhereWithoutOwnerInputSchema;
