import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeCreateWithoutBotInputSchema } from './SmartTradeCreateWithoutBotInputSchema';
import { SmartTradeUncheckedCreateWithoutBotInputSchema } from './SmartTradeUncheckedCreateWithoutBotInputSchema';
import { SmartTradeCreateOrConnectWithoutBotInputSchema } from './SmartTradeCreateOrConnectWithoutBotInputSchema';
import { SmartTradeCreateManyBotInputEnvelopeSchema } from './SmartTradeCreateManyBotInputEnvelopeSchema';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';

export const SmartTradeUncheckedCreateNestedManyWithoutBotInputSchema: z.ZodType<Prisma.SmartTradeUncheckedCreateNestedManyWithoutBotInput> = z.object({
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutBotInputSchema),z.lazy(() => SmartTradeCreateWithoutBotInputSchema).array(),z.lazy(() => SmartTradeUncheckedCreateWithoutBotInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutBotInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => SmartTradeCreateOrConnectWithoutBotInputSchema),z.lazy(() => SmartTradeCreateOrConnectWithoutBotInputSchema).array() ]).optional(),
  createMany: z.lazy(() => SmartTradeCreateManyBotInputEnvelopeSchema).optional(),
  connect: z.union([ z.lazy(() => SmartTradeWhereUniqueInputSchema),z.lazy(() => SmartTradeWhereUniqueInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.SmartTradeUncheckedCreateNestedManyWithoutBotInput>;

export default SmartTradeUncheckedCreateNestedManyWithoutBotInputSchema;
