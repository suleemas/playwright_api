const env = process.env.env || 'dev';

const ENV_CONFIG = {
  dev: {
    client_id: 'test-pos',
    client_secret: 'TzkZHlOEMTHqt5WUGaAAADHRL5F6OxH2',
  },
  uat: {
    client_id: 'test-pos-uat-001',
    client_secret: 'Y4X3wmIBMbhCQYdcOXtPIKSod7ojnE64',
  },
};

const SSO_TOKEN_REQUEST_DATA = {
  tokenRequest: {
    grant_type: 'password',
    client_id: ENV_CONFIG[env].client_id,
    client_secret: ENV_CONFIG[env].client_secret,
    username: 'phacharaphon.lim@ascendcorp.com',
    password: 'Jp05032544.',
    scope: 'openid',
  },
};

module.exports = { SSO_TOKEN_REQUEST_DATA };
