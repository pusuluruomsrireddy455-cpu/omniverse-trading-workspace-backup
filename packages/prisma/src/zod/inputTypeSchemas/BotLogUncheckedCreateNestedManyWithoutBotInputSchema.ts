import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotLogCreateWithoutBotInputSchema } from './BotLogCreateWithoutBotInputSchema';
import { BotLogUncheckedCreateWithoutBotInputSchema } from './BotLogUncheckedCreateWithoutBotInputSchema';
import { BotLogCreateOrConnectWithoutBotInputSchema } from './BotLogCreateOrConnectWithoutBotInputSchema';
import { BotLogCreateManyBotInputEnvelopeSchema } from './BotLogCreateManyBotInputEnvelopeSchema';
import { BotLogWhereUniqueInputSchema } from './BotLogWhereUniqueInputSchema';

export const BotLogUncheckedCreateNestedManyWithoutBotInputSchema: z.ZodType<Prisma.BotLogUncheckedCreateNestedManyWithoutBotInput> = z.object({
  create: z.union([ z.lazy(() => BotLogCreateWithoutBotInputSchema),z.lazy(() => BotLogCreateWithoutBotInputSchema).array(),z.lazy(() => BotLogUncheckedCreateWithoutBotInputSchema),z.lazy(() => BotLogUncheckedCreateWithoutBotInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => BotLogCreateOrConnectWithoutBotInputSchema),z.lazy(() => BotLogCreateOrConnectWithoutBotInputSchema).array() ]).optional(),
  createMany: z.lazy(() => BotLogCreateManyBotInputEnvelopeSchema).optional(),
  connect: z.union([ z.lazy(() => BotLogWhereUniqueInputSchema),z.lazy(() => BotLogWhereUniqueInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.BotLogUncheckedCreateNestedManyWithoutBotInput>;

export default BotLogUncheckedCreateNestedManyWithoutBotInputSchema;
