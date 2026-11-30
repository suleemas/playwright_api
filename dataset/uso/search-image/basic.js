const { IMAGE_PATHS } = require('./image-paths');

const USO_BASIC_DATA = {
  searchValid: { image_path: IMAGE_PATHS.VALID_IMAGE_PATH },
  missingImagePath: {},
  imagePathNotFound: { image_path: IMAGE_PATHS.NOT_FOUND_IMAGE_PATH },
  unsupportedFileType: { image_path: IMAGE_PATHS.UNSUPPORTED_FILE_PATH },
};

module.exports = { USO_BASIC_DATA };
