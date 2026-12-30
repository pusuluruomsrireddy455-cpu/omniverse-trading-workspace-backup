import { z } from 'zod';

/////////////////////////////////////////
// MARKET PROVIDER RECORD SCHEMA
/////////////////////////////////////////

export const MarketProviderRecordSchema = z.object({
  providerId: z.string(),
  displayName: z.string(),
  tier: z.string(),
  enabled: z.boolean(),
  configured: z.boolean(),
  minuteQuotaLimit: z.number().int().nullable(),
  dailyQuotaLimit: z.number().int().nullable(),
  monthlyQuotaLimit: z.number().int().nullable(),
  priority: z.number().int(),
  updatedAt: z.coerce.date(),
})

export type MarketProviderRecord = z.infer<typeof MarketProviderRecordSchema>

export default MarketProviderRecordSchema;
