import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotCountOutputTypeSelectSchema } from './BotCountOutputTypeSelectSchema';

export const BotCountOutputTypeArgsSchema: z.ZodType<Prisma.BotCountOutputTypeDefaultArgs> = z.object({
  select: z.lazy(() => BotCountOutputTypeSelectSchema).nullish(),
}).strict();

export default BotCountOutputTypeSelectSchema;
