import { z } from 'zod';

export const MarketQuoteRecordScalarFieldEnumSchema = z.enum(['id','instrumentId','symbol','assetClass','exchange','price','currency','volume','marketCap','eventTimestamp','retrievedAt','provider','dataSource','classification','validationStatus','qualityScore','issuesJson']);

export default MarketQuoteRecordScalarFieldEnumSchema;
