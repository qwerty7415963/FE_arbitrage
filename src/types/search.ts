export type WalletSearchMatch = 'exact_address' | 'address_prefix' | 'display_name' | 'fuzzy';

export type MarketSearchMatch =
  'exact_symbol' | 'symbol_prefix' | 'base_asset' | 'contains' | 'fuzzy';

export interface SearchVenue {
  code: string;
  name: string;
}

export interface SearchWalletItem {
  address: string;
  display_name: string | null;
  venue: string;
  venues: SearchVenue[];
  match: WalletSearchMatch;
}

export interface SearchMarketItem {
  venue: string;
  venue_name: string;
  market: string;
  base_asset: string | null;
  canonical_symbol: string | null;
  instrument_type: string | null;
  watched: boolean;
  match: MarketSearchMatch;
}

export interface SearchSuggestData {
  query: string;
  wallets: SearchWalletItem[];
  markets: SearchMarketItem[];
}

export interface SearchSuggestResponse {
  success: boolean;
  data: SearchSuggestData;
}
