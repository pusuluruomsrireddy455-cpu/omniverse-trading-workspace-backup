import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotCreateWithoutExchangeAccountInputSchema } from './BotCreateWithoutExchangeAccountInputSchema';
import { BotUncheckedCreateWithoutExchangeAccountInputSchema } from './BotUncheckedCreateWithoutExchangeAccountInputSchema';
import { BotCreateOrConnectWithoutExchangeAccountInputSchema } from './BotCreateOrConnectWithoutExchangeAccountInputSchema';
import { BotCreateManyExchangeAccountInputEnvelopeSchema } from './BotCreateManyExchangeAccountInputEnvelopeSchema';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';

export const BotCreateNestedManyWithoutExchangeAccountInputSchema: z.ZodType<Prisma.BotCreateNestedManyWithoutExchangeAccountInput> = z.object({
  create: z.union([ z.lazy(() => BotCreateWithoutExchangeAccountInputSchema),z.lazy(() => BotCreateWithoutExchangeAccountInputSchema).array(),z.lazy(() => BotUncheckedCreateWithoutExchangeAccountInputSchema),z.lazy(() => BotUncheckedCreateWithoutExchangeAccountInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => BotCreateOrConnectWithoutExchangeAccountInputSchema),z.lazy(() => BotCreateOrConnectWithoutExchangeAccountInputSchema).array() ]).optional(),
  createMany: z.lazy(() => BotCreateManyExchangeAccountInputEnvelopeSchema).optional(),
  connect: z.union([ z.lazy(() => BotWhereUniqueInputSchema),z.lazy(() => BotWhereUniqueInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.BotCreateNestedManyWithoutExchangeAccountInput>;

export default BotCreateNestedManyWithoutExchangeAccountInputSchema;
