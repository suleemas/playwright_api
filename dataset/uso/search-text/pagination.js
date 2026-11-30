const USO_PAGINATION_DATA = {
  limitOmitted: { keyword: 'นม' },
  limitZero: { keyword: 'นม', limit: 0 },
  limitMax: { keyword: 'นม', limit: 1000 },
  limitAboveMax: { keyword: 'นม', limit: 1001 },
  limitNegative: { keyword: 'นม', limit: -1 },
  offsetOmitted: { keyword: 'นม' },
  offsetMax: { keyword: 'นม', offset: 10000, limit: 0 },
  offsetAboveMax: { keyword: 'นม', offset: 10001, limit: 0 },
  offsetNegative: { keyword: 'นม', offset: -1 },
  offsetPlusLimitExceedsWindow: { keyword: 'นม', offset: 9981, limit: 20 },
};

module.exports = { USO_PAGINATION_DATA };
