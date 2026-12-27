import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotUpdateWithoutOwnerInputSchema } from './BotUpdateWithoutOwnerInputSchema';
import { BotUncheckedUpdateWithoutOwnerInputSchema } from './BotUncheckedUpdateWithoutOwnerInputSchema';
import { BotCreateWithoutOwnerInputSchema } from './BotCreateWithoutOwnerInputSchema';
import { BotUncheckedCreateWithoutOwnerInputSchema } from './BotUncheckedCreateWithoutOwnerInputSchema';

export const BotUpsertWithWhereUniqueWithoutOwnerInputSchema: z.ZodType<Prisma.BotUpsertWithWhereUniqueWithoutOwnerInput> = z.object({
  where: z.lazy(() => BotWhereUniqueInputSchema),
  update: z.union([ z.lazy(() => BotUpdateWithoutOwnerInputSchema),z.lazy(() => BotUncheckedUpdateWithoutOwnerInputSchema) ]),
  create: z.union([ z.lazy(() => BotCreateWithoutOwnerInputSchema),z.lazy(() => BotUncheckedCreateWithoutOwnerInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotUpsertWithWhereUniqueWithoutOwnerInput>;

export default BotUpsertWithWhereUniqueWithoutOwnerInputSchema;
