function randomSuffix(length = 6) {
  return Math.random().toString(36).substring(2, 2 + length);
}

function createClientId(prefix = 'client', options = {}) {
  const length = options.length || 8;
  const suffix = randomSuffix(length);
  return options.timestamp
    ? `${prefix}-${Date.now().toString(36)}-${suffix}`
    : `${prefix}-${suffix}`;
}

function createPublicClientPayload(clientId, overrides = {}) {
  return {
    client_id: clientId,
    public_client: true,
    name: 'Register Client',
    description: 'ทดสอบ add Client',
    service_accounts_enabled: false,
    direct_access_grants_enabled: true,
    ...overrides,
  };
}

function createPosClientPayload(clientId, overrides = {}) {
  return {
    client_id: clientId,
    public_client: false,
    name: 'Register Client',
    description: 'ทดสอบ add Client',
    service_accounts_enabled: true,
    direct_access_grants_enabled: false,
    ...overrides,
  };
}

function createRequiredRegistrationData(overrides = {}) {
  const suffix = randomSuffix();
  return {
    username: overrides.username || `TestAPI_${suffix}`,
    password: overrides.password || '12345678',
    confirm_password: overrides.confirm_password || overrides.password || '12345678',
  };
}

function createRegistrationData(overrides = {}) {
  const suffix = randomSuffix();
  const username = overrides.username || `TestAPI_${suffix}`;
  const email = overrides.email || `user_${Date.now()}_${suffix}@gmail.com`;

  const data = {
    username,
    password: overrides.password || '12345678',
    confirm_password: overrides.confirm_password || overrides.password || '12345678',
  };

  if (overrides.attributes !== undefined) {
    data.attributes = overrides.attributes;
  } else {
    data.attributes = {
      first_name: 'Test',
      last_name: 'สมหมาย',
      email,
      phone: '+66812345678',
      partner_id: 'partner-01',
      role: ['user'],
    };
  }

  if (overrides.extraFields) {
    Object.assign(data, overrides.extraFields);
  }

  return data;
}

function createLoginRegistrationData(overrides = {}) {
  const data = createRegistrationData({
    ...overrides,
    password: overrides.password || 'Jj12345678',
    confirm_password: overrides.confirm_password || overrides.password || 'Jj12345678',
  });
  return data;
}

module.exports = {
  randomSuffix,
  createClientId,
  createPublicClientPayload,
  createPosClientPayload,
  createRegistrationData,
  createLoginRegistrationData,
  createRequiredRegistrationData,
};