const { test } = require('@playwright/test');
const userInfoApi = require('../../commons/sso/api-client/user-info');
const userInfoAssertions = require('../../commons/sso/assertions/user-info');
const { taggedTest } = require('../../commons/sso/sso-test-helpers');

test.describe('SSO auth API', () => {
  test.describe('valid token flow', () => {
    let accessToken;

    test.beforeEach(async ({ request }) => {
      const { tokenResponse, tokenBody } = await userInfoApi.requestAccessToken(request);
      userInfoAssertions.expectTokenResponse(tokenResponse, tokenBody);
      accessToken = tokenBody.access_token;
    });

    taggedTest(['smoke', 'regression'])('should retrieve user info with a valid access token',
      async ({ request }) => {
        const { response, body } = await userInfoApi.requestUserInfo(request, accessToken);
        userInfoAssertions.expectUserInfoResponse(response, body);
      },
    );

    taggedTest(['smoke', 'regression'])(
      'should return error when authorization token is converted to uppercase',
      async ({ request }) => {
        const uppercaseToken = accessToken.toUpperCase();
        const { response, body } = await userInfoApi.requestUserInfo(request, uppercaseToken);
        userInfoAssertions.expectUserInfoErrorResponse(
          response,
          body,
          'The provided token is invalid or has expired.',
          'invalid_token_expired',
          'Step 2: uppercase token',
          401,
          'fail',
        );
      },
    );
  });

  taggedTest(['smoke', 'regression'])('should return error when authorization header is missing',
    async ({ request }) => {
      const { response, body } = await userInfoApi.requestUserInfo(
        request,
        undefined,
        false,
      );
      userInfoAssertions.expectUserInfoErrorResponse(
        response,
        body,
        'Authorization token required.',
        'token_required',
        'Step 2: missing header',
        401,
        'fail',
      );
    },
  );

  taggedTest(['smoke', 'regression'])('should return error when authorization token is invalid',
    async ({ request }) => {
      const { response, body } = await userInfoApi.requestUserInfo(
        request,
        'invalid_token',
      );
      userInfoAssertions.expectUserInfoErrorResponse(
        response,
        body,
        'The provided token is invalid or has expired.',
        'invalid_token_expired',
        'Step 2: invalid token',
        401,
        'fail',
      );
    },
  );
});
