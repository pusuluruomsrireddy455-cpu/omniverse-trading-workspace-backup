import { z } from 'zod';

export const MarketInstrumentScalarFieldEnumSchema = z.enum(['instrumentId','symbol','displayName','assetClass','exchange','currency','baseCurrency','providerSymbol','tickSize','minQty','tradable','timezone','createdAt','updatedAt']);

export default MarketInstrumentScalarFieldEnumSchema;
