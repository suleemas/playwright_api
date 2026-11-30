const { IMAGE_PATHS } = require('./image-paths');
const P = IMAGE_PATHS.VALID_IMAGE_PATH;

const USO_STATUS_DATA = {
  statusActiveLower: { image_path: P, filter: { status: 'active' } },
  statusShortUpper: { image_path: P, filter: { status: 'A' } },
  statusShortLower: { image_path: P, filter: { status: 'a' } },
  statusInactive: { image_path: P, filter: { status: 'INACTIVE' } },
};

module.exports = { USO_STATUS_DATA };
