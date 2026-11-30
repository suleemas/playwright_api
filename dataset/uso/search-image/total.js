const { IMAGE_PATHS } = require('./image-paths');
const P = IMAGE_PATHS.VALID_IMAGE_PATH;

const USO_TOTAL_DATA = {
  defaultRequest: { image_path: P },
  limitFive: { image_path: P, limit: 5 },
  offsetNineLimitFive: { image_path: P, offset: 9, limit: 5 },
  limitZero: { image_path: P, limit: 0 },
};

module.exports = { USO_TOTAL_DATA };
