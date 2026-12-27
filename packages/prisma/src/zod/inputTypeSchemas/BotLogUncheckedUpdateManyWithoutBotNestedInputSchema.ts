import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotLogCreateWithoutBotInputSchema } from './BotLogCreateWithoutBotInputSchema';
import { BotLogUncheckedCreateWithoutBotInputSchema } from './BotLogUncheckedCreateWithoutBotInputSchema';
import { BotLogCreateOrConnectWithoutBotInputSchema } from './BotLogCreateOrConnectWithoutBotInputSchema';
import { BotLogUpsertWithWhereUniqueWithoutBotInputSchema } from './BotLogUpsertWithWhereUniqueWithoutBotInputSchema';
import { BotLogCreateManyBotInputEnvelopeSchema } from './BotLogCreateManyBotInputEnvelopeSchema';
import { BotLogWhereUniqueInputSchema } from './BotLogWhereUniqueInputSchema';
import { BotLogUpdateWithWhereUniqueWithoutBotInputSchema } from './BotLogUpdateWithWhereUniqueWithoutBotInputSchema';
import { BotLogUpdateManyWithWhereWithoutBotInputSchema } from './BotLogUpdateManyWithWhereWithoutBotInputSchema';
import { BotLogScalarWhereInputSchema } from './BotLogScalarWhereInputSchema';

export const BotLogUncheckedUpdateManyWithoutBotNestedInputSchema: z.ZodType<Prisma.BotLogUncheckedUpdateManyWithoutBotNestedInput> = z.object({
  create: z.union([ z.lazy(() => BotLogCreateWithoutBotInputSchema),z.lazy(() => BotLogCreateWithoutBotInputSchema).array(),z.lazy(() => BotLogUncheckedCreateWithoutBotInputSchema),z.lazy(() => BotLogUncheckedCreateWithoutBotInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => BotLogCreateOrConnectWithoutBotInputSchema),z.lazy(() => BotLogCreateOrConnectWithoutBotInputSchema).array() ]).optional(),
  upsert: z.union([ z.lazy(() => BotLogUpsertWithWhereUniqueWithoutBotInputSchema),z.lazy(() => BotLogUpsertWithWhereUniqueWithoutBotInputSchema).array() ]).optional(),
  createMany: z.lazy(() => BotLogCreateManyBotInputEnvelopeSchema).optional(),
  set: z.union([ z.lazy(() => BotLogWhereUniqueInputSchema),z.lazy(() => BotLogWhereUniqueInputSchema).array() ]).optional(),
  disconnect: z.union([ z.lazy(() => BotLogWhereUniqueInputSchema),z.lazy(() => BotLogWhereUniqueInputSchema).array() ]).optional(),
  delete: z.union([ z.lazy(() => BotLogWhereUniqueInputSchema),z.lazy(() => BotLogWhereUniqueInputSchema).array() ]).optional(),
  connect: z.union([ z.lazy(() => BotLogWhereUniqueInputSchema),z.lazy(() => BotLogWhereUniqueInputSchema).array() ]).optional(),
  update: z.union([ z.lazy(() => BotLogUpdateWithWhereUniqueWithoutBotInputSchema),z.lazy(() => BotLogUpdateWithWhereUniqueWithoutBotInputSchema).array() ]).optional(),
  updateMany: z.union([ z.lazy(() => BotLogUpdateManyWithWhereWithoutBotInputSchema),z.lazy(() => BotLogUpdateManyWithWhereWithoutBotInputSchema).array() ]).optional(),
  deleteMany: z.union([ z.lazy(() => BotLogScalarWhereInputSchema),z.lazy(() => BotLogScalarWhereInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.BotLogUncheckedUpdateManyWithoutBotNestedInput>;

export default BotLogUncheckedUpdateManyWithoutBotNestedInputSchema;
