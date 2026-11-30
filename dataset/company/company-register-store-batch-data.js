const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function openings() {
  const hours = [{ from: '07:00:00', to: '20:00:00' }];
  return Object.fromEntries(DAYS.map((day) => [day, hours]));
}

function createExistingStoreConflictData(existingStores, sellerId) {
  const [first, second] = existingStores;
  return {
    stores: [
      {
        store_id: first.store_id,
        seller_id: sellerId,
        store_code: 'ZZZ1888',
        name_th: 'Lotus’s Go Fresh Rama 4',
        name_en: '',
        area: '',
        type: '',
        delivery_types: [{ id: 1, name: 'odm', trade_radius: 3, trade_postcode: ['10110'] }],
        lat: 13.71988,
        lon: 100.565721,
        address: 'เลขที่ 2825/22 ถนนพระรามที่ 4 แขวงคลองตัน เขตคลองเตย กรุงเทพมหานคร 10110',
        trade_code: '',
        trade_name: '',
        trade_zipcode: '10110',
        trade_district: 'คลองเตย',
        trade_subdistrict: 'คลองตัน',
        status: 1,
        openings: openings(),
      },
      {
        store_id: second.store_id,
        seller_id: sellerId,
        store_code: 'AAAA1888',
        name_th: 'Lotus’s Go Fresh Rama 4',
        name_en: '',
        area: '',
        type: '',
        delivery_types: [{ id: 1, name: 'odm', trade_radius: 3, trade_postcode: ['10110'] }],
        lat: 13.71988,
        lon: 100.565721,
        address: 'เลขที่ 2825/22 ถนนพระรามที่ 4 แขวงคลองตัน เขตคลองเตย กรุงเทพมหานคร 10110',
        trade_code: '',
        trade_name: '',
        trade_zipcode: '10110',
        trade_district: 'คลองเตย',
        trade_subdistrict: 'คลองตัน',
        status: 1,
        openings: openings(),
      },
    ],
    expectedMessage: `Store IDs already exist for seller: [${first.store_id} ${second.store_id}]`,
  };
}

module.exports = {
  createExistingStoreConflictData,
};
