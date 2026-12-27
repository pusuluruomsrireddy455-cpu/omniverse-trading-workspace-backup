import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotCreateWithoutOwnerInputSchema } from './BotCreateWithoutOwnerInputSchema';
import { BotUncheckedCreateWithoutOwnerInputSchema } from './BotUncheckedCreateWithoutOwnerInputSchema';
import { BotCreateOrConnectWithoutOwnerInputSchema } from './BotCreateOrConnectWithoutOwnerInputSchema';
import { BotCreateManyOwnerInputEnvelopeSchema } from './BotCreateManyOwnerInputEnvelopeSchema';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';

export const BotUncheckedCreateNestedManyWithoutOwnerInputSchema: z.ZodType<Prisma.BotUncheckedCreateNestedManyWithoutOwnerInput> = z.object({
  create: z.union([ z.lazy(() => BotCreateWithoutOwnerInputSchema),z.lazy(() => BotCreateWithoutOwnerInputSchema).array(),z.lazy(() => BotUncheckedCreateWithoutOwnerInputSchema),z.lazy(() => BotUncheckedCreateWithoutOwnerInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => BotCreateOrConnectWithoutOwnerInputSchema),z.lazy(() => BotCreateOrConnectWithoutOwnerInputSchema).array() ]).optional(),
  createMany: z.lazy(() => BotCreateManyOwnerInputEnvelopeSchema).optional(),
  connect: z.union([ z.lazy(() => BotWhereUniqueInputSchema),z.lazy(() => BotWhereUniqueInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.BotUncheckedCreateNestedManyWithoutOwnerInput>;

export default BotUncheckedCreateNestedManyWithoutOwnerInputSchema;
