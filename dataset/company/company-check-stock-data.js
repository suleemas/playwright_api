module.exports = {
  sellerId: 94,
  getStoresBody: { store_id: 26028 },
  seedProducts: [
    {
      product_id: 1076384,
      product_code: '208119496456538',
      price_base: 35,
      price_sale: 35,
      price_flashsale: 0,
      qty: 9999,
      status: 0,
      slab_prices: {
        slab_price_description: 'Slab: ลด 6 บ./ชิ้น เมื่อซื้อ 5 ขึ้นไป, ลด 9 บ./ชิ้น เมื่อซื้อ 10 ขึ้นไป',
        multi_price_tiers: [
          { price: 69, qty: 5, tier: 1 },
          { price: 66, qty: 10, tier: 2 },
        ],
      },
    },
  ],
  expectedSyncedProduct: {
    price_base: 109,
    price_sale: 100,
    qty: 20000,
    status: 1,
    slab_prices: {
      slab_price_description: 'ลด 5 บ./ชิ้น เมื่อซื้อ 3 ขึ้นไป, ลด 15 บ./ชิ้น เมื่อซื้อ 6 ขึ้นไป',
      multi_price_tiers: [
        { price: 95, qty: 3, tier: 1 },
        { price: 85, qty: 6, tier: 2 },
      ],
    },
  },
};
