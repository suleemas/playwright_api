const SELLER_ID = '93';

module.exports = {
  SELLER_ID,
  invalidSellerId: '99999999999',
  invalidStoreId: 999,
  mixedStoreIdsInvalid: 78907777111,
  fallbackStoreId: 4294967295,
  fixedValidStoreId: 1,
  pageLimit: 2,
  filters: {
    noBody: {},
    offsetZero: { offset: 0 },
    offsetPositive: { offset: 2 },
    limitNegative: { limit: -1 },
    limitZero: { limit: 0 },
    queryTradeAreaZero: { query_trade_area: 0 },
    queryTradeAreaOne: { offset: 0, limit: 1, query_trade_area: 1 },
    queryTradeAreaAboveOne: { offset: 0, limit: 20, query_trade_area: 2 },
    hasStoreCodeOne: { has_store_code: 1 },
    hasStoreCodeAboveOne: { has_store_code: 2 },
  },
};
