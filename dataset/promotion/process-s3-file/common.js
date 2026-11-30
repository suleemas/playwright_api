// Shared by every dataset/promotion/process-s3-file/<function>.js.

const SELLER = { GOFRESH: 92, HYPER: 93 };

// A value may be plain (same on every env) or { dev: ..., uat: ... }.
function resolveForEnv(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value;
  const env = (process.env.env || 'dev').toLowerCase();
  if (!(env in value)) {
    throw new Error(`No value configured for env "${env}" (have: ${Object.keys(value).join(', ')})`);
  }
  return value[env];
}

module.exports = { SELLER, resolveForEnv };
