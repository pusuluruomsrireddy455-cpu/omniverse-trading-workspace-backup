import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotLogSelectSchema } from '../inputTypeSchemas/BotLogSelectSchema';
import { BotLogIncludeSchema } from '../inputTypeSchemas/BotLogIncludeSchema';

export const BotLogArgsSchema: z.ZodType<Prisma.BotLogDefaultArgs> = z.object({
  select: z.lazy(() => BotLogSelectSchema).optional(),
  include: z.lazy(() => BotLogIncludeSchema).optional(),
}).strict();

export default BotLogArgsSchema;
