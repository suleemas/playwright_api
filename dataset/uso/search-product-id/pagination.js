const USO_PAGINATION_DATA = {
  limitOmitted: {},
  limitZero: { limit: 0 },
  limitMax: { limit: 1000 },
  limitAboveMax: { limit: 1001 },
  limitNegative: { limit: -1 },
  offsetOmitted: {},
  offsetMax: { offset: 10000, limit: 0 },
  offsetAboveMax: { offset: 10001, limit: 0 },
  offsetNegative: { offset: -1 },
  offsetPlusLimitExceedsWindow: { offset: 9981, limit: 20 },
};

module.exports = { USO_PAGINATION_DATA };
