import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotCreateWithoutExchangeAccountInputSchema } from './BotCreateWithoutExchangeAccountInputSchema';
import { BotUncheckedCreateWithoutExchangeAccountInputSchema } from './BotUncheckedCreateWithoutExchangeAccountInputSchema';
import { BotCreateOrConnectWithoutExchangeAccountInputSchema } from './BotCreateOrConnectWithoutExchangeAccountInputSchema';
import { BotUpsertWithWhereUniqueWithoutExchangeAccountInputSchema } from './BotUpsertWithWhereUniqueWithoutExchangeAccountInputSchema';
import { BotCreateManyExchangeAccountInputEnvelopeSchema } from './BotCreateManyExchangeAccountInputEnvelopeSchema';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotUpdateWithWhereUniqueWithoutExchangeAccountInputSchema } from './BotUpdateWithWhereUniqueWithoutExchangeAccountInputSchema';
import { BotUpdateManyWithWhereWithoutExchangeAccountInputSchema } from './BotUpdateManyWithWhereWithoutExchangeAccountInputSchema';
import { BotScalarWhereInputSchema } from './BotScalarWhereInputSchema';

export const BotUncheckedUpdateManyWithoutExchangeAccountNestedInputSchema: z.ZodType<Prisma.BotUncheckedUpdateManyWithoutExchangeAccountNestedInput> = z.object({
  create: z.union([ z.lazy(() => BotCreateWithoutExchangeAccountInputSchema),z.lazy(() => BotCreateWithoutExchangeAccountInputSchema).array(),z.lazy(() => BotUncheckedCreateWithoutExchangeAccountInputSchema),z.lazy(() => BotUncheckedCreateWithoutExchangeAccountInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => BotCreateOrConnectWithoutExchangeAccountInputSchema),z.lazy(() => BotCreateOrConnectWithoutExchangeAccountInputSchema).array() ]).optional(),
  upsert: z.union([ z.lazy(() => BotUpsertWithWhereUniqueWithoutExchangeAccountInputSchema),z.lazy(() => BotUpsertWithWhereUniqueWithoutExchangeAccountInputSchema).array() ]).optional(),
  createMany: z.lazy(() => BotCreateManyExchangeAccountInputEnvelopeSchema).optional(),
  set: z.union([ z.lazy(() => BotWhereUniqueInputSchema),z.lazy(() => BotWhereUniqueInputSchema).array() ]).optional(),
  disconnect: z.union([ z.lazy(() => BotWhereUniqueInputSchema),z.lazy(() => BotWhereUniqueInputSchema).array() ]).optional(),
  delete: z.union([ z.lazy(() => BotWhereUniqueInputSchema),z.lazy(() => BotWhereUniqueInputSchema).array() ]).optional(),
  connect: z.union([ z.lazy(() => BotWhereUniqueInputSchema),z.lazy(() => BotWhereUniqueInputSchema).array() ]).optional(),
  update: z.union([ z.lazy(() => BotUpdateWithWhereUniqueWithoutExchangeAccountInputSchema),z.lazy(() => BotUpdateWithWhereUniqueWithoutExchangeAccountInputSchema).array() ]).optional(),
  updateMany: z.union([ z.lazy(() => BotUpdateManyWithWhereWithoutExchangeAccountInputSchema),z.lazy(() => BotUpdateManyWithWhereWithoutExchangeAccountInputSchema).array() ]).optional(),
  deleteMany: z.union([ z.lazy(() => BotScalarWhereInputSchema),z.lazy(() => BotScalarWhereInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.BotUncheckedUpdateManyWithoutExchangeAccountNestedInput>;

export default BotUncheckedUpdateManyWithoutExchangeAccountNestedInputSchema;
