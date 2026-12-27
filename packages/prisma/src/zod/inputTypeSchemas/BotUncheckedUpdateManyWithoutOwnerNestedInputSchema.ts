import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotCreateWithoutOwnerInputSchema } from './BotCreateWithoutOwnerInputSchema';
import { BotUncheckedCreateWithoutOwnerInputSchema } from './BotUncheckedCreateWithoutOwnerInputSchema';
import { BotCreateOrConnectWithoutOwnerInputSchema } from './BotCreateOrConnectWithoutOwnerInputSchema';
import { BotUpsertWithWhereUniqueWithoutOwnerInputSchema } from './BotUpsertWithWhereUniqueWithoutOwnerInputSchema';
import { BotCreateManyOwnerInputEnvelopeSchema } from './BotCreateManyOwnerInputEnvelopeSchema';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotUpdateWithWhereUniqueWithoutOwnerInputSchema } from './BotUpdateWithWhereUniqueWithoutOwnerInputSchema';
import { BotUpdateManyWithWhereWithoutOwnerInputSchema } from './BotUpdateManyWithWhereWithoutOwnerInputSchema';
import { BotScalarWhereInputSchema } from './BotScalarWhereInputSchema';

export const BotUncheckedUpdateManyWithoutOwnerNestedInputSchema: z.ZodType<Prisma.BotUncheckedUpdateManyWithoutOwnerNestedInput> = z.object({
  create: z.union([ z.lazy(() => BotCreateWithoutOwnerInputSchema),z.lazy(() => BotCreateWithoutOwnerInputSchema).array(),z.lazy(() => BotUncheckedCreateWithoutOwnerInputSchema),z.lazy(() => BotUncheckedCreateWithoutOwnerInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => BotCreateOrConnectWithoutOwnerInputSchema),z.lazy(() => BotCreateOrConnectWithoutOwnerInputSchema).array() ]).optional(),
  upsert: z.union([ z.lazy(() => BotUpsertWithWhereUniqueWithoutOwnerInputSchema),z.lazy(() => BotUpsertWithWhereUniqueWithoutOwnerInputSchema).array() ]).optional(),
  createMany: z.lazy(() => BotCreateManyOwnerInputEnvelopeSchema).optional(),
  set: z.union([ z.lazy(() => BotWhereUniqueInputSchema),z.lazy(() => BotWhereUniqueInputSchema).array() ]).optional(),
  disconnect: z.union([ z.lazy(() => BotWhereUniqueInputSchema),z.lazy(() => BotWhereUniqueInputSchema).array() ]).optional(),
  delete: z.union([ z.lazy(() => BotWhereUniqueInputSchema),z.lazy(() => BotWhereUniqueInputSchema).array() ]).optional(),
  connect: z.union([ z.lazy(() => BotWhereUniqueInputSchema),z.lazy(() => BotWhereUniqueInputSchema).array() ]).optional(),
  update: z.union([ z.lazy(() => BotUpdateWithWhereUniqueWithoutOwnerInputSchema),z.lazy(() => BotUpdateWithWhereUniqueWithoutOwnerInputSchema).array() ]).optional(),
  updateMany: z.union([ z.lazy(() => BotUpdateManyWithWhereWithoutOwnerInputSchema),z.lazy(() => BotUpdateManyWithWhereWithoutOwnerInputSchema).array() ]).optional(),
  deleteMany: z.union([ z.lazy(() => BotScalarWhereInputSchema),z.lazy(() => BotScalarWhereInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.BotUncheckedUpdateManyWithoutOwnerNestedInput>;

export default BotUncheckedUpdateManyWithoutOwnerNestedInputSchema;
