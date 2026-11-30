const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-image/api-client');
const assertions = require('../../../commons/uso/search-image/assertions');
const { USO_BASIC_DATA } = require('../../../dataset/uso/search-image/basic');
const { IMAGE_PATHS } = require('../../../dataset/uso/search-image/image-paths');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Image API - Basic', () => {
  taggedTest(['smoke', 'regression'])('TC_01: should return visually similar products for a valid image_path with default pagination', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_BASIC_DATA.searchValid);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { limit: 20, offset: 0 });
  });

  taggedTest(['smoke', 'regression'])('TC_02: should return 400 when image_path is missing', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_BASIC_DATA.missingImagePath);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Please provide a valid image_path');
  });

  taggedTest(['regression'])('TC_03: should return 408 when image_path never resolves to an object in S3', async ({ request }) => {
    // Sheet title originally said 404; later confirmed real behavior was an
    // immediate 400 "Not found image from image_path".
    // CHANGED 2026-10-30 (dev, via Fuji): image_path is now plugged into an
    // async upload pipeline, so the API can no longer distinguish "will
    // never exist" from "not uploaded yet" -- there is no more immediate
    // "not found". Instead it retries/polls internally and then gives up
    // with HTTP 408 in a completely different envelope shape (see
    // assertions.expectRequestTimeoutError).
    // Dev's own estimate was "~15s", but an actual Postman run measured
    // 30.6s -- trusting the measured number over the verbal estimate.
    // Postman's status line confirmed 408 at the HTTP level too (not just
    // the "code": 408 field inside the body). Bumping this test's own
    // timeout to 60s: the playwright.config.js default (30s) would cut it
    // off at almost exactly the observed 30.6s wait, so this needs real
    // headroom, not just a small buffer over the dev estimate.
    test.setTimeout(60000);
    const { response, responseBody } = await apiClient.searchImage(request, USO_BASIC_DATA.imagePathNotFound);
    expect(response.status()).toBe(408);
    assertions.expectRequestTimeoutError(responseBody, { stepName: 'TC_03' });
  });

  taggedTest(['regression'])('TC_04: should return 400 when image_path points to an unsupported file type', async ({ request }) => {
    // Sheet title says 415, but the confirmed real behavior (per QA note) is 400.
    const { response, responseBody } = await apiClient.searchImage(request, USO_BASIC_DATA.unsupportedFileType);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Unsupported file type');
  });

  const mimeTypeSamples = Object.entries(IMAGE_PATHS.MIME_TYPE_SAMPLES);
  for (const [label, imagePath] of mimeTypeSamples) {
    taggedTest(['regression'])(`TC_32: should accept a supported ${label.toUpperCase()} image`, async ({ request }) => {
      const { response, responseBody } = await apiClient.searchImage(request, { image_path: imagePath });
      expect(response.status()).toBe(200);
      assertions.expectSearchSuccessResponse(responseBody);
    });
  }

  taggedTest(['regression'])('TC_96: should reject a GIF image in every case (GIF is not an officially supported format)', async ({ request }) => {
    // Confirmed 2026-10-30 (dev, via Fuji): GIF used to be listed in the spec
    // as a supported format (and used to be covered by the TC_32 loop above),
    // but dev confirmed GIF is rejected in EVERY case -- not only when
    // animated. The spec's "GIF supported" line is stale; this is the real,
    // confirmed behavior. Same 400 response shape as a corrupt/undecodable
    // image (see assertions.expectValidationError).
    const { response, responseBody } = await apiClient.searchImage(request, { image_path: IMAGE_PATHS.UNSUPPORTED_GIF_PATH });
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Invalid or unsupported image file');
  });

  taggedTest(['regression'])('TC_97: should return 400 when the image file is corrupt / cannot be decoded', async ({ request }) => {
    // AZP-24580 spec review: a corrupt/undecodable image is a DIFFERENT case
    // from an unrecognized MIME type (TC_04) even though both are 400 --
    // "Unsupported file type" is for a header/MIME the server can't even
    // identify, while "Invalid or unsupported image file" is for a format it
    // does recognize but whose pixel/container data is broken (same message
    // family as the GIF-reject case in TC_96). Fixture is a real JPEG
    // truncated mid-scan (header/markers intact) -- see
    // dataset/uso/search-image/image-paths.js for how it was generated and
    // confirmed undecodable with Pillow.
    const { response, responseBody } = await apiClient.searchImage(request, { image_path: IMAGE_PATHS.CORRUPT_IMAGE_PATH });
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Invalid or unsupported image file');
  });

  taggedTest(['regression'])('TC_98: should return 413 when the image file exceeds the 25 MiB size limit', async ({ request }) => {
    // AZP-24580 spec review: IMAGE_TOO_LARGE (413) -- file exceeds 25 MiB.
    // Fixture is a tiny 100x100 image (far under the pixel limit) padded to
    // ~26 MiB after its JPEG EOI marker, so only the file-size check can
    // trip this -- see dataset/uso/search-image/image-paths.js.
    // Message confirmed 2026-10-30 (real run, via Fuji) -- same wording for
    // both the file-size and pixel-count variants of IMAGE_TOO_LARGE (see
    // TC_99). It DOES come back through the normal JSON envelope, not a
    // proxy/gateway plain-text page.
    const { response, responseBody } = await apiClient.searchImage(request, { image_path: IMAGE_PATHS.TOO_LARGE_FILESIZE_PATH });
    expect(response.status()).toBe(413);
    assertions.expectValidationError(responseBody, 'Image file is too large', { stepName: 'TC_98' });
  });

  taggedTest(['regression'])('TC_99: should return 413 when the image exceeds the 24,000,000 px limit', async ({ request }) => {
    // AZP-24580 spec review: IMAGE_TOO_LARGE (413) -- exceeds IMAGE_MAX_PIXELS
    // (default 24,000,000 px). Fixture is 5000x5000 = 25,000,000 px, solid
    // color so the file itself is tiny (~82 KB, far under the size limit),
    // so only the pixel-count check can trip this -- see
    // dataset/uso/search-image/image-paths.js.
    // Message confirmed 2026-10-30 (real run, via Fuji) -- same exact
    // wording as TC_98's file-size variant.
    const { response, responseBody } = await apiClient.searchImage(request, { image_path: IMAGE_PATHS.TOO_MANY_PIXELS_PATH });
    expect(response.status()).toBe(413);
    assertions.expectValidationError(responseBody, 'Image file is too large', { stepName: 'TC_99' });
  });
});
