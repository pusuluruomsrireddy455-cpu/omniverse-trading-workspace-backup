import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateWithoutBotsInputSchema } from './ExchangeAccountCreateWithoutBotsInputSchema';
import { ExchangeAccountUncheckedCreateWithoutBotsInputSchema } from './ExchangeAccountUncheckedCreateWithoutBotsInputSchema';
import { ExchangeAccountCreateOrConnectWithoutBotsInputSchema } from './ExchangeAccountCreateOrConnectWithoutBotsInputSchema';
import { ExchangeAccountUpsertWithWhereUniqueWithoutBotsInputSchema } from './ExchangeAccountUpsertWithWhereUniqueWithoutBotsInputSchema';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';
import { ExchangeAccountUpdateWithWhereUniqueWithoutBotsInputSchema } from './ExchangeAccountUpdateWithWhereUniqueWithoutBotsInputSchema';
import { ExchangeAccountUpdateManyWithWhereWithoutBotsInputSchema } from './ExchangeAccountUpdateManyWithWhereWithoutBotsInputSchema';
import { ExchangeAccountScalarWhereInputSchema } from './ExchangeAccountScalarWhereInputSchema';

export const ExchangeAccountUncheckedUpdateManyWithoutBotsNestedInputSchema: z.ZodType<Prisma.ExchangeAccountUncheckedUpdateManyWithoutBotsNestedInput> = z.object({
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutBotsInputSchema),z.lazy(() => ExchangeAccountCreateWithoutBotsInputSchema).array(),z.lazy(() => ExchangeAccountUncheckedCreateWithoutBotsInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutBotsInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => ExchangeAccountCreateOrConnectWithoutBotsInputSchema),z.lazy(() => ExchangeAccountCreateOrConnectWithoutBotsInputSchema).array() ]).optional(),
  upsert: z.union([ z.lazy(() => ExchangeAccountUpsertWithWhereUniqueWithoutBotsInputSchema),z.lazy(() => ExchangeAccountUpsertWithWhereUniqueWithoutBotsInputSchema).array() ]).optional(),
  set: z.union([ z.lazy(() => ExchangeAccountWhereUniqueInputSchema),z.lazy(() => ExchangeAccountWhereUniqueInputSchema).array() ]).optional(),
  disconnect: z.union([ z.lazy(() => ExchangeAccountWhereUniqueInputSchema),z.lazy(() => ExchangeAccountWhereUniqueInputSchema).array() ]).optional(),
  delete: z.union([ z.lazy(() => ExchangeAccountWhereUniqueInputSchema),z.lazy(() => ExchangeAccountWhereUniqueInputSchema).array() ]).optional(),
  connect: z.union([ z.lazy(() => ExchangeAccountWhereUniqueInputSchema),z.lazy(() => ExchangeAccountWhereUniqueInputSchema).array() ]).optional(),
  update: z.union([ z.lazy(() => ExchangeAccountUpdateWithWhereUniqueWithoutBotsInputSchema),z.lazy(() => ExchangeAccountUpdateWithWhereUniqueWithoutBotsInputSchema).array() ]).optional(),
  updateMany: z.union([ z.lazy(() => ExchangeAccountUpdateManyWithWhereWithoutBotsInputSchema),z.lazy(() => ExchangeAccountUpdateManyWithWhereWithoutBotsInputSchema).array() ]).optional(),
  deleteMany: z.union([ z.lazy(() => ExchangeAccountScalarWhereInputSchema),z.lazy(() => ExchangeAccountScalarWhereInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.ExchangeAccountUncheckedUpdateManyWithoutBotsNestedInput>;

export default ExchangeAccountUncheckedUpdateManyWithoutBotsNestedInputSchema;
