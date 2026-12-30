import { z } from 'zod';

export const HistoricalCandleRecordScalarFieldEnumSchema = z.enum(['id','instrumentId','symbol','timeframe','timestamp','open','high','low','close','volume','currency','provider','classification','retrievedAt']);

export default HistoricalCandleRecordScalarFieldEnumSchema;
