const { IMAGE_PATHS } = require('./image-paths');
const P = IMAGE_PATHS.VALID_IMAGE_PATH;

const USO_PAGINATION_DATA = {
  limitOmitted: { image_path: P },
  limitZero: { image_path: P, limit: 0 },
  limitMax: { image_path: P, limit: 1000 },
  limitAboveMax: { image_path: P, limit: 1001 },
  limitNegative: { image_path: P, limit: -1 },
  offsetOmitted: { image_path: P },
  // Note: source sheet flags that per shared Acceptance Criteria, the
  // current branch may only accept offset 0-50 — confirm the live limit
  // before relying on this case accepting offset=1000.
  offsetMax: { image_path: P, offset: 10000, limit: 0 },
  offsetAboveMax: { image_path: P, offset: 10001, limit: 0 },
  offsetNegative: { image_path: P, offset: -1 },
  offsetPlusLimitExceedsWindow: { image_path: P, offset: 9981, limit: 20 },
};

module.exports = { USO_PAGINATION_DATA };
