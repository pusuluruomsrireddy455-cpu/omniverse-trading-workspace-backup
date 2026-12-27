import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotCreateWithoutOwnerInputSchema } from './BotCreateWithoutOwnerInputSchema';
import { BotUncheckedCreateWithoutOwnerInputSchema } from './BotUncheckedCreateWithoutOwnerInputSchema';

export const BotCreateOrConnectWithoutOwnerInputSchema: z.ZodType<Prisma.BotCreateOrConnectWithoutOwnerInput> = z.object({
  where: z.lazy(() => BotWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => BotCreateWithoutOwnerInputSchema),z.lazy(() => BotUncheckedCreateWithoutOwnerInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotCreateOrConnectWithoutOwnerInput>;

export default BotCreateOrConnectWithoutOwnerInputSchema;
