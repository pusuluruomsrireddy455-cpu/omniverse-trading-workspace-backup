import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeCreateWithoutBotInputSchema } from './SmartTradeCreateWithoutBotInputSchema';
import { SmartTradeUncheckedCreateWithoutBotInputSchema } from './SmartTradeUncheckedCreateWithoutBotInputSchema';
import { SmartTradeCreateOrConnectWithoutBotInputSchema } from './SmartTradeCreateOrConnectWithoutBotInputSchema';
import { SmartTradeUpsertWithWhereUniqueWithoutBotInputSchema } from './SmartTradeUpsertWithWhereUniqueWithoutBotInputSchema';
import { SmartTradeCreateManyBotInputEnvelopeSchema } from './SmartTradeCreateManyBotInputEnvelopeSchema';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';
import { SmartTradeUpdateWithWhereUniqueWithoutBotInputSchema } from './SmartTradeUpdateWithWhereUniqueWithoutBotInputSchema';
import { SmartTradeUpdateManyWithWhereWithoutBotInputSchema } from './SmartTradeUpdateManyWithWhereWithoutBotInputSchema';
import { SmartTradeScalarWhereInputSchema } from './SmartTradeScalarWhereInputSchema';

export const SmartTradeUncheckedUpdateManyWithoutBotNestedInputSchema: z.ZodType<Prisma.SmartTradeUncheckedUpdateManyWithoutBotNestedInput> = z.object({
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutBotInputSchema),z.lazy(() => SmartTradeCreateWithoutBotInputSchema).array(),z.lazy(() => SmartTradeUncheckedCreateWithoutBotInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutBotInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => SmartTradeCreateOrConnectWithoutBotInputSchema),z.lazy(() => SmartTradeCreateOrConnectWithoutBotInputSchema).array() ]).optional(),
  upsert: z.union([ z.lazy(() => SmartTradeUpsertWithWhereUniqueWithoutBotInputSchema),z.lazy(() => SmartTradeUpsertWithWhereUniqueWithoutBotInputSchema).array() ]).optional(),
  createMany: z.lazy(() => SmartTradeCreateManyBotInputEnvelopeSchema).optional(),
  set: z.union([ z.lazy(() => SmartTradeWhereUniqueInputSchema),z.lazy(() => SmartTradeWhereUniqueInputSchema).array() ]).optional(),
  disconnect: z.union([ z.lazy(() => SmartTradeWhereUniqueInputSchema),z.lazy(() => SmartTradeWhereUniqueInputSchema).array() ]).optional(),
  delete: z.union([ z.lazy(() => SmartTradeWhereUniqueInputSchema),z.lazy(() => SmartTradeWhereUniqueInputSchema).array() ]).optional(),
  connect: z.union([ z.lazy(() => SmartTradeWhereUniqueInputSchema),z.lazy(() => SmartTradeWhereUniqueInputSchema).array() ]).optional(),
  update: z.union([ z.lazy(() => SmartTradeUpdateWithWhereUniqueWithoutBotInputSchema),z.lazy(() => SmartTradeUpdateWithWhereUniqueWithoutBotInputSchema).array() ]).optional(),
  updateMany: z.union([ z.lazy(() => SmartTradeUpdateManyWithWhereWithoutBotInputSchema),z.lazy(() => SmartTradeUpdateManyWithWhereWithoutBotInputSchema).array() ]).optional(),
  deleteMany: z.union([ z.lazy(() => SmartTradeScalarWhereInputSchema),z.lazy(() => SmartTradeScalarWhereInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.SmartTradeUncheckedUpdateManyWithoutBotNestedInput>;

export default SmartTradeUncheckedUpdateManyWithoutBotNestedInputSchema;
