import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserWhereUniqueInputSchema } from './UserWhereUniqueInputSchema';
import { UserCreateWithoutBotsInputSchema } from './UserCreateWithoutBotsInputSchema';
import { UserUncheckedCreateWithoutBotsInputSchema } from './UserUncheckedCreateWithoutBotsInputSchema';

export const UserCreateOrConnectWithoutBotsInputSchema: z.ZodType<Prisma.UserCreateOrConnectWithoutBotsInput> = z.object({
  where: z.lazy(() => UserWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => UserCreateWithoutBotsInputSchema),z.lazy(() => UserUncheckedCreateWithoutBotsInputSchema) ]),
}).strict() as z.ZodType<Prisma.UserCreateOrConnectWithoutBotsInput>;

export default UserCreateOrConnectWithoutBotsInputSchema;
