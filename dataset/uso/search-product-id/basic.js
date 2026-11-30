const USO_BASIC_DATA = {
  emptyBody: {},

  // product_id has a vector: filters/pagination are still honored, but the
  // search itself is driven by the vector, not by name/description.
  vectorIgnoresNameDescription: {
    name: 'นม',
    description: 'นมสดพาสเจอร์ไรส์ กล่อง 200ml',
    offset: 0,
    limit: 3,
    filter: {
      status: 'ACTIVE',
      seller_id: 1,
      category_ids: [],
      min_score: 50,
      is_all_products: 1,
    },
  },

  noVectorNameOnly: { name: 'นมเมจิ' },
  noVectorDescriptionOnly: { description: 'นมสดพาสเจอร์ไรส์ กล่อง 200ml' },
  noVectorNameAndDescription: {
    name: 'นมเมจิ',
    description: 'นมสดพาสเจอร์ไรส์ กล่อง 200ml',
    offset: 0,
    limit: 3,
    filter: { is_all_products: 0 },
  },

  nameTooLong: { name: 'ก'.repeat(501) },
  descriptionTooLong: { description: 'ก'.repeat(501) },
};

module.exports = { USO_BASIC_DATA };
