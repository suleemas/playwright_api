/**
 * Fill in real, valid image paths (pointing to existing objects on S3) before
 * running these tests against a live environment.
 *
 * VALID_IMAGE_PATH is reused by every "happy path" test case across all
 * uso-search-image-*.spec.js files — set it once here.
 */
const IMAGE_PATHS = {
  // e.g. 'test/images/real/IMG_3999.jpg'
  VALID_IMAGE_PATH: 'core-uso-search/test/images/test.jpeg',

  // Alternate image used ONLY by the 3 cases (2026-10-31, per explicit
  // instruction) where VALID_IMAGE_PATH's own neighborhood could not
  // surface a rare-but-confirmed-real second filter value even at
  // limit=1000 (the server's hard max): TC_47 (brand_ids OR), TC_60
  // (product_type_ids OR), TC_66 (product_group_ids OR). Whether THIS
  // image's neighborhood actually ranks those rare values any higher has
  // not been confirmed yet -- needs a real run to check.
  MILK_GLASS_IMAGE_PATH: 'core-uso-search/test/images/Milk_glass.jpg',

  // Used for the product_type_ids OR tests (TC_59/60/61, 2026-10-31, per
  // explicit instruction) -- replaces the earlier VALID_IMAGE_PATH /
  // MILK_GLASS_IMAGE_PATH split with a single image for all three. Whether
  // its neighborhood actually ranks product_type_id=3 within reach has NOT
  // been confirmed yet -- needs a real run to check.
  TEST_WORTHY_IMAGE_PATH: 'core-uso-search/test/images/รูปที่น่าเทส.png',

  // TC_03 — intentionally does not resolve to a real object.
  // Fixed 2026-10-30: the real run showed this returning "Please provide a
  // valid image_path" instead of the expected "Not found image from
  // image_path" -- root cause was this test data, not the message. The old
  // value ('test/image/does-not-exist') had neither the 'core-uso-search/'
  // prefix nor a file extension that every other real path here has, so it
  // was getting caught by basic path-FORMAT validation before the API ever
  // got to looking it up in S3. Switched to a path with the right shape
  // (prefix + extension) that still doesn't resolve to a real object.
  //
  // Further changed 2026-10-30 (dev, via Fuji): this path no longer gets an
  // immediate 400 at all -- image_path is now plugged into an async upload
  // pipeline, so a never-resolving path makes the API retry/poll internally
  // and eventually give up with HTTP 408 in a different envelope. See
  // assertions.expectRequestTimeoutError and TC_03 in
  // uso-search-image-basic.spec.js for the full story and confirmed timing.
  NOT_FOUND_IMAGE_PATH: 'core-uso-search/test/images/does-not-exist.jpg',

  // TC_04 — intentionally not an image file, no need to change.
  UNSUPPORTED_FILE_PATH: 'core-uso-search/test/images/heic.heic',

  // TC_32 — one real image per officially supported format.
  //
  // GIF was removed from this list on 2026-10-30: dev confirmed (via Fuji)
  // that GIF is NOT supported in any case, not just when animated -- see
  // UNSUPPORTED_GIF_PATH / TC_96 below. The spec sheet still lists GIF as
  // supported; that line is stale/wrong, not this test.
  //
  // Still missing real samples for bmp/tiff (both are in the spec's
  // supported-format list but have no sample here yet) -- separate gap,
  // not yet added.
  MIME_TYPE_SAMPLES: {
    jpg: 'core-uso-search/test/images/รูปน้ำโออิชิ.jpeg',
    png: 'core-uso-search/test/images/png-transparent-mythical-phoenix-watercolor-resplendent-flaming-phoenix-bird-thumbnail.png',
    webp: 'core-uso-search/test/images/webp.webp',
  },

  // TC_96 -- confirmed 2026-10-30 (dev, via Fuji): GIF is rejected in every
  // case (not just animated GIF), with the same 400 "Invalid or unsupported
  // image file" message used for a corrupt/undecodable image. Reusing the
  // same real GIF file that used to live in MIME_TYPE_SAMPLES above.
  UNSUPPORTED_GIF_PATH: 'core-uso-search/test/images/gif.gif',

  // TC_97 -- corrupt / undecodable image. Header/markers are intact (so this
  // is NOT the "Unsupported file type" / unknown-MIME case) but the scan
  // data is cut off partway through, so any real decoder fails. Generated
  // locally at fixtures/test-images/corrupt-truncated-midscan.jpg (a real
  // noisy JPEG truncated at 50% of its length -- verified undecodable with
  // Pillow: "image file is truncated").
  // TODO (Fuji): upload fixtures/test-images/corrupt-truncated-midscan.jpg to
  // S3 at this path before running TC_97 against a live environment.
  CORRUPT_IMAGE_PATH: 'core-uso-search/test/images/corrupt-truncated.jpeg',

  // TC_98/TC_99 -- IMAGE_TOO_LARGE (413): exceeds the 25 MiB file-size limit,
  // or exceeds IMAGE_MAX_PIXELS (default 24,000,000 px). Two separate
  // fixtures so each test isolates ONE of the two conditions:
  //   - too-large-filesize: 100x100 px (10,000 px, nowhere near the pixel
  //     limit) padded with random bytes after the JPEG EOI marker to ~26
  //     MiB on disk -- decodes fine as 100x100, so only the file-size check
  //     can trip it.
  //   - too-many-pixels: 5000x5000 = 25,000,000 px (just over the 24M
  //     limit), solid color so PNG compresses it to ~82 KB -- nowhere near
  //     the file-size limit, so only the pixel-count check can trip it.
  // Both generated locally under fixtures/test-images/.
  // TODO (Fuji): upload both fixtures/test-images/*.{jpg,png} files below to
  // S3 at these paths before running TC_98/TC_99 against a live environment.
  TOO_LARGE_FILESIZE_PATH: 'core-uso-search/test/images/too-large-filesize-26mib.jpg',
  TOO_MANY_PIXELS_PATH: 'core-uso-search/test/images/too-many-pixels-25megapixels.png',
};

module.exports = { IMAGE_PATHS };
