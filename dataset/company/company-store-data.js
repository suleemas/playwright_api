const STORE_ID_BASE = 100_000_000 + Math.floor(Math.random() * 800_000_000);
let nextStoreId = STORE_ID_BASE;

const NAMES = [
  'Data Marge สาขาเซ็นทรัล',
  'Data Marge สาขาลาดพร้าว',
  'Data Marge สาขาสีลม',
  'Data Marge สาขาอโศก',
  'Data Marge สาขาบางนา',
  'Data Marge สาขารังสิต',
  'Data Marge สาขาพระราม2',
  'Data Marge สาขาเมืองทอง',
];

const DELIVERY_NAMES = [
  'Test Alpha',
  'Test Beta',
  'Test Gamma',
  'Test Delta',
  'Test Epsilon',
  'Test Zeta',
  'Test Theta',
  'Test Lambda',
];

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function randomEmail() {
  return `store_${Math.random().toString(36).slice(2, 8)}@example.com`;
}

function allocateStoreIds(count) {
  return Array.from({ length: count }, () => {
    nextStoreId += 1;
    return nextStoreId;
  });
}

function registrationData(storeId) {
  const openingHours = [{ from: '08:00:00', to: '21:00:00' }];
  return {
    store_id: storeId,
    seller_id: 93,
    company_id: 93,
    store_code: '5119',
    name_th: 'บัวใหญ่',
    name_en: '',
    trade_country: 'Thailand',
    trade_timezone: 'GMT+7 Bangkok',
    lat: 15.596245,
    lon: 102.419311,
    address: 'ตำบลบัวใหญ่ อำเภอบัวใหญ่ นครราชสีมา 30120 Thailand',
    trade_code: '',
    trade_name: '',
    trade_zipcode: '30120',
    trade_district: 'อำเภอบัวใหญ่',
    trade_subdistrict: 'ตำบลบัวใหญ่',
    status: 0,
    openings: {
      sun: openingHours,
      mon: openingHours,
      tue: openingHours,
      wed: openingHours,
      thu: openingHours,
      fri: openingHours,
      sat: openingHours,
    },
    first_open_at: '0001-01-01 00:00:00',
    created_at: '2021-10-27 15:31:02',
    updated_at: '2025-06-06 11:22:25',
    supportPhoneNumber: '0990000320',
    state: 'นครราชสีมา',
    storeEmail: 'SH_TH-5119-O2O@lotuss.com',
    delivery_hours: '',
    street: '296/1 ถ.นิเวศรัตน์',
    name_rider_app: 'Bua Yai',
    cdb1: 0,
    cdb2: 0,
    cdb3: 0,
    distance: 100000,
  };
}

function baseStoreUpdate(storeId, overrides = {}) {
  return {
    store_id: storeId,
    seller_id: 93,
    store_code: 'S6394',
    name_th: randomItem(NAMES),
    name_en: 'Test Data Merge_Store',
    trade_country: 'TH',
    trade_timezone: 'Asia/Bangkok',
    lat: 13.7563,
    lon: 100.5018,
    address: '123 Street...',
    trade_code: 'T001',
    trade_name: 'Main Trade',
    trade_zipcode: '10200',
    trade_district: 'Phra Nakhon',
    trade_subdistrict: 'Wat Ratchabophit',
    status: 1,
    openings: {
      sun: [{ from: '09:00', to: '18:00' }],
      mon: [{ from: '09:00', to: '18:00' }],
      tue: [],
      wed: [],
      thu: [],
      fri: [],
      sat: [],
    },
    first_open_at: '2023-01-01T09:00:00',
    supportPhoneNumber: '02-123-4567',
    state: 'Bangkok',
    storeEmail: randomEmail(),
    delivery_hours: '09:00-18:00',
    street: 'Main St.',
    name_rider_app: 'RiderApp',
    ...overrides,
  };
}

function deliveryType(id, name, overrides = {}) {
  return {
    id,
    name,
    trade_radius: 5,
    trade_postcode: ['33230', '33140', '33150', '33110', '33000'],
    trade_subdistrict: ['Phra Borom Maha Ratchawang'],
    trade_area: [],
    payment_types: [1, 2, 5, 7],
    status: 1,
    is_polygon: 1,
    ...overrides,
  };
}

function createTc01Data() {
  const [storeId] = allocateStoreIds(1);
  const name = randomItem(NAMES);
  const email = randomEmail();
  const store = baseStoreUpdate(storeId, {
    testss: 'no have field',
    name_th: name,
    name_en: 'Data Test merge_store_batch',
    first_open_at: '2006-01-02 15:04:05',
    storeEmail: email,
  });

  return {
    registrationStores: [registrationData(storeId)],
    stores: [store],
    expectedStores: [{
      store_id: storeId,
      seller_id: 93,
      store_code: 'S6394',
      name_th: name,
      name_en: store.name_en,
      trade_country: store.trade_country,
      trade_timezone: store.trade_timezone,
      lat: store.lat,
      lon: store.lon,
      address: store.address,
      trade_code: store.trade_code,
      trade_name: store.trade_name,
      trade_zipcode: store.trade_zipcode,
      trade_district: store.trade_district,
      trade_subdistrict: store.trade_subdistrict,
      status: store.status,
      openings: store.openings,
      first_open_at: store.first_open_at,
      supportPhoneNumber: store.supportPhoneNumber,
      state: store.state,
      storeEmail: email,
      delivery_hours: store.delivery_hours,
      street: store.street,
      name_rider_app: store.name_rider_app,
    }],
    forbiddenFields: ['testss'],
    storeIds: [storeId],
  };
}

function createTc02Data() {
  const ids = allocateStoreIds(3);
  const names = [randomItem(NAMES), randomItem(NAMES), randomItem(NAMES)];
  const emails = [randomEmail(), randomEmail(), randomEmail()];
  const stores = [
    baseStoreUpdate(ids[0], {
      company_id: 93,
      AAAAAA: 'dasdsadsada',
      store_code: 'S6394s',
      name_th: names[0],
      first_open_at: '2006-01-02 15:04:07',
      storeEmail: emails[0],
    }),
    {
      ...baseStoreUpdate(ids[1], {
        store_code: 'S6395',
        name_th: names[1],
        name_en: 'Data Test merge_store_batch',
        trade_country: '',
        lat: 13.75,
        lon: 100.52,
        address: '456 Another Street...',
        trade_code: 'T002',
        trade_name: 'Secondary Trade',
        trade_zipcode: '10300',
        trade_district: 'Dusit',
        trade_subdistrict: 'Dusit',
        status: 1,
        first_open_at: '2006-01-02T15:04:08',
        supportPhoneNumber: '02-987-6543',
        storeEmail: emails[1],
        delivery_hours: 'varies',
        street: 'Second St.',
        name_rider_app: 'RiderApp2',
      }),
      IDS_Test: 88889900,
      openings: {
        sun: [],
        mon: [{ from: '10:00', to: '19:00' }],
        tue: [{ from: '11:00', to: '20:00' }],
        wed: [{ from: '12:00', to: '21:00' }],
        thu: [{ from: '10:30', to: '19:30' }],
        fri: [{ from: '09:00', to: '17:00' }],
        sat: [{ from: '08:00', to: '16:00' }],
      },
      created_at: '2021-10-27 15:31:02',
      updated_at: '2025-06-06 11:22:25',
    },
    baseStoreUpdate(ids[2], {
      store_code: 'S6396',
      name_th: names[2],
      name_en: 'Data Test merge_store_batch',
      lat: 13.74,
      lon: 100.53,
      address: '789 New Street...',
      trade_code: 'T003',
      trade_name: 'Third Trade',
      trade_zipcode: '10400',
      trade_district: 'Ratchathewi',
      trade_subdistrict: 'Makkasan',
      status: 1,
      first_open_at: '20060102150409',
      supportPhoneNumber: '02-555-0000',
      storeEmail: emails[2],
      delivery_hours: '24H',
      street: 'Third St.',
      name_rider_app: 'RiderApp3',
      openings: {
        sun: [],
        mon: [{ from: '00:00', to: '00:00' }],
        tue: [],
        wed: [],
        thu: [],
        fri: [],
        sat: [],
      },
    }),
  ];

  return {
    registrationStores: ids.map(registrationData),
    stores,
    expectedStores: stores.map((store) => ({
      store_id: store.store_id,
      seller_id: store.seller_id,
      store_code: store.store_code,
      name_th: store.name_th,
      name_en: store.name_en,
      trade_country: store.trade_country,
      trade_timezone: store.trade_timezone,
      lat: store.lat,
      lon: store.lon,
      address: store.address,
      trade_code: store.trade_code,
      trade_name: store.trade_name,
      trade_zipcode: store.trade_zipcode,
      trade_district: store.trade_district,
      trade_subdistrict: store.trade_subdistrict,
      status: store.status,
      openings: store.openings,
      supportPhoneNumber: store.supportPhoneNumber,
      state: store.state,
      storeEmail: store.storeEmail,
      delivery_hours: store.delivery_hours,
      street: store.street,
      name_rider_app: store.name_rider_app,
    })),
    forbiddenFields: ['AAAAAA', 'IDS_Test'],
    storeIds: ids,
  };
}

function createTc03Data() {
  const [storeId] = allocateStoreIds(1);
  const name = randomItem(NAMES);
  const deliveryName = randomItem(DELIVERY_NAMES);
  const email = randomEmail();
  const polygon = [[
    [100.637131, 13.612315],
    [100.679016, 13.616986],
    [100.652237, 13.631667],
    [100.637131, 13.612315],
  ]];
  const store = baseStoreUpdate(storeId, {
    'ทดสอบฟิวส์นี้': 333,
    name_th: name,
    name_en: 'Test Data Merge_Store',
    status: 1,
    delivery_types: [deliveryType(100, deliveryName, {
      test_Field: 'ไม่มีฟิวส์นี้',
      trade_postcode: [
        '33230', '33140', '33150', '33110', '33000', '33120', '33250',
        '33130', '33240', '33270', '34260', '34160', '34360', '33180',
        '33160', '33190', '33170',
      ],
      trade_area: polygon,
    })],
    first_open_at: '2023-01-01T09:00:00',
    storeEmail: email,
  });
  const expectedStore = {
    store_id: storeId,
    seller_id: 93,
    company_id: 93,
    store_code: store.store_code,
    name_th: name,
    name_en: store.name_en,
    trade_country: store.trade_country,
    trade_timezone: store.trade_timezone,
    lat: store.lat,
    lon: store.lon,
    address: store.address,
    trade_code: store.trade_code,
    trade_name: store.trade_name,
    trade_zipcode: store.trade_zipcode,
    trade_district: store.trade_district,
    trade_subdistrict: store.trade_subdistrict,
    status: store.status,
    first_open_at: '2023-01-01 09:00:00',
    supportPhoneNumber: store.supportPhoneNumber,
    state: store.state,
    storeEmail: email,
    delivery_hours: store.delivery_hours,
    street: store.street,
    name_rider_app: store.name_rider_app,
    cdb1: 0,
    cdb2: 0,
    cdb3: 0,
    distance: 100000,
    openings: store.openings,
  };

  return {
    registrationStores: [registrationData(storeId)],
    stores: [store],
    expectedStores: [{
      ...expectedStore,
      delivery_types: [{
        id: 100,
        name: deliveryName,
        trade_radius: 5,
        trade_postcode: store.delivery_types[0].trade_postcode,
        trade_subdistrict: ['Phra Borom Maha Ratchawang'],
        trade_area: polygon,
        payment_types: [1, 2, 5, 7],
        status: 1,
        is_polygon: 1,
      }],
    }],
    forbiddenFields: ['ทดสอบฟิวส์นี้', 'delivery_types[0].test_Field'],
    storeIds: [storeId],
  };
}

function createTc04Data() {
  const [firstId, thirdId] = allocateStoreIds(2);
  const firstName = randomItem(NAMES);
  const thirdName = randomItem(NAMES);
  const deliveryName = randomItem(DELIVERY_NAMES);
  const firstEmail = randomEmail();
  const thirdEmail = randomEmail();
  const firstStore = baseStoreUpdate(firstId, {
    'ทดสอบฟิวส์นี้': 333,
    name_th: firstName,
    name_en: 'Test Data Merge_Store',
    status: 1,
    delivery_types: [deliveryType(1, deliveryName, { test_Field: 'ไม่มีฟิวส์นี้' })],
    first_open_at: '2023-01-01T09:00:00',
    storeEmail: firstEmail,
  });
  const missingStore = baseStoreUpdate(5522300000, {
    store_code: 'S6395',
    unknown_field_1: 'test',
    name_th: 'สาขา 4',
    name_en: 'Test Store 2',
    lat: 13.75,
    lon: 100.52,
    address: '456 Street...',
    trade_code: 'T002',
    trade_name: 'Second Trade',
    trade_zipcode: '10300',
    trade_district: 'Dusit',
    trade_subdistrict: 'Dusit',
    delivery_types: [deliveryType(2, 'Delivery', {
      trade_radius: 10,
      trade_postcode: ['10300'],
      trade_subdistrict: ['Dusit'],
      payment_types: [1, 2],
      is_polygon: 0,
    })],
    openings: {
      sun: [],
      mon: [{ from: '10:00', to: '19:00' }],
      tue: [{ from: '10:00', to: '19:00' }],
      wed: [],
      thu: [],
      fri: [],
      sat: [],
    },
    first_open_at: '2023-02-01T10:00:00',
    supportPhoneNumber: '02-999-1111',
    storeEmail: 'store2@example.com',
    delivery_hours: '10:00-19:00',
    street: 'Second St.',
    name_rider_app: 'RiderApp2',
  });
  const thirdStore = baseStoreUpdate(thirdId, {
    store_code: 'S6396',
    extra_test_flag: true,
    name_th: thirdName,
    name_en: 'Test Store 3',
    lat: 13.74,
    lon: 100.53,
    address: '789 Street...',
    trade_code: 'T003',
    trade_name: 'Third Trade',
    trade_zipcode: '10400',
    trade_district: 'Ratchathewi',
    trade_subdistrict: 'Makkasan',
    status: 0,
    delivery_types: [
      deliveryType(19, 'Test_MageStore', {
        trade_radius: 3,
        trade_postcode: ['10400'],
        trade_subdistrict: ['Makkasan'],
        trade_area: [
          [[[100.5018, 13.7563], [100.5020, 13.7565], [100.5022, 13.7563], [100.5018, 13.7563]]],
          [[[100.5030, 13.7570], [100.5035, 13.7575], [100.5040, 13.7570], [100.5030, 13.7570]]],
        ],
        payment_types: [1],
      }),
      deliveryType(20, 'Pickup', {
        trade_radius: 3,
        trade_postcode: ['10400'],
        trade_subdistrict: ['Makkasan'],
        payment_types: [1],
        status: 0,
        is_polygon: 0,
      }),
      deliveryType(21, 'Pickup', {
        trade_radius: 3,
        trade_postcode: ['10400'],
        trade_subdistrict: ['Makkasan'],
        payment_types: [1],
        status: 0,
      }),
    ],
    openings: {
      sun: [],
      mon: [{ from: '00:00', to: '00:00' }],
      tue: [],
      wed: [],
      thu: [],
      fri: [],
      sat: [],
    },
    first_open_at: '2023-03-01T00:00:00',
    supportPhoneNumber: '02-888-2222',
    storeEmail: thirdEmail,
    delivery_hours: '24H',
    street: 'Third St.',
    name_rider_app: 'RiderApp3',
  });

  const expectedFirst = {
    store_id: firstId,
    seller_id: 93,
    company_id: 93,
    store_code: firstStore.store_code,
    name_th: firstName,
    name_en: firstStore.name_en,
    trade_country: firstStore.trade_country,
    trade_timezone: firstStore.trade_timezone,
    lat: firstStore.lat,
    lon: firstStore.lon,
    address: firstStore.address,
    trade_code: firstStore.trade_code,
    trade_name: firstStore.trade_name,
    trade_zipcode: firstStore.trade_zipcode,
    trade_district: firstStore.trade_district,
    trade_subdistrict: firstStore.trade_subdistrict,
    status: firstStore.status,
    first_open_at: '2023-01-01 09:00:00',
    supportPhoneNumber: firstStore.supportPhoneNumber,
    state: firstStore.state,
    storeEmail: firstEmail,
    delivery_hours: firstStore.delivery_hours,
    street: firstStore.street,
    name_rider_app: firstStore.name_rider_app,
    cdb1: 0,
    cdb2: 0,
    cdb3: 0,
    distance: 100000,
    openings: firstStore.openings,
    delivery_types: [{
      id: 1,
      name: deliveryName,
      trade_radius: 5,
      trade_postcode: ['33230', '33140', '33150', '33110', '33000'],
      trade_subdistrict: ['Phra Borom Maha Ratchawang'],
      trade_area: [],
      payment_types: [1, 2, 5, 7],
      status: 1,
      is_polygon: 1,
    }],
  };
  const expectedThird = {
    store_id: thirdId,
    seller_id: 93,
    company_id: 93,
    store_code: thirdStore.store_code,
    name_th: thirdName,
    name_en: thirdStore.name_en,
    trade_country: thirdStore.trade_country,
    trade_timezone: thirdStore.trade_timezone,
    lat: thirdStore.lat,
    lon: thirdStore.lon,
    address: thirdStore.address,
    trade_code: thirdStore.trade_code,
    trade_name: thirdStore.trade_name,
    trade_zipcode: thirdStore.trade_zipcode,
    trade_district: thirdStore.trade_district,
    trade_subdistrict: thirdStore.trade_subdistrict,
    status: thirdStore.status,
    first_open_at: '2023-03-01 00:00:00',
    supportPhoneNumber: thirdStore.supportPhoneNumber,
    state: thirdStore.state,
    storeEmail: thirdEmail,
    delivery_hours: thirdStore.delivery_hours,
    street: thirdStore.street,
    name_rider_app: thirdStore.name_rider_app,
    cdb1: 0,
    cdb2: 0,
    cdb3: 0,
    distance: 100000,
    openings: thirdStore.openings,
    delivery_types: thirdStore.delivery_types,
  };

  return {
    registrationStores: [registrationData(firstId), registrationData(thirdId)],
    stores: [firstStore, missingStore, thirdStore],
    expectedStores: [expectedFirst, expectedThird],
    missingStoreId: missingStore.store_id,
    failedStoreCount: 1,
    successfulUpdateCount: 2,
    forbiddenFields: ['ทดสอบฟิวส์นี้', 'extra_test_flag'],
    storeIds: [firstId, thirdId],
  };
}

function createTc06Data() {
  const stores = [
    baseStoreUpdate(8888, {
      seller_id: 3,
      store_code: 'S6394',
      'ทดสอบฟิวส์นี้': 333,
      name_th: 'สาขา 3',
      status: 1,
      delivery_types: [deliveryType(1, 'Test', {
        trade_postcode: ['33230', '33140', '33150', '33110', '33000'],
      })],
      storeEmail: 'store@example.com',
    }),
    baseStoreUpdate(9999, {
      seller_id: 3,
      store_code: 'S6395',
      unknown_field_1: 'test',
      name_th: 'สาขา 4',
      name_en: 'Test Store 2',
      lat: 13.75,
      lon: 100.52,
      address: '456 Street...',
      trade_code: 'T002',
      trade_name: 'Second Trade',
      trade_zipcode: '10300',
      trade_district: 'Dusit',
      trade_subdistrict: 'Dusit',
      delivery_types: [deliveryType(2, 'Delivery', {
        trade_radius: 10,
        trade_postcode: ['10300'],
        trade_subdistrict: ['Dusit'],
        payment_types: [1, 2],
        is_polygon: 0,
      })],
      openings: {
        sun: [],
        mon: [{ from: '10:00', to: '19:00' }],
        tue: [{ from: '10:00', to: '19:00' }],
        wed: [],
        thu: [],
        fri: [],
        sat: [],
      },
      first_open_at: '2023-02-01T10:00:00',
      supportPhoneNumber: '02-999-1111',
      storeEmail: 'store2@example.com',
      delivery_hours: '10:00-19:00',
      street: 'Second St.',
      name_rider_app: 'RiderApp2',
    }),
    baseStoreUpdate(7777, {
      seller_id: 3,
      store_code: 'S6396',
      extra_test_flag: true,
      name_th: 'สาขา 5',
      name_en: 'Test Store 3',
      lat: 13.74,
      lon: 100.53,
      address: '789 Street...',
      trade_code: 'T003',
      trade_name: 'Third Trade',
      trade_zipcode: '10400',
      trade_district: 'Ratchathewi',
      trade_subdistrict: 'Makkasan',
      status: 0,
      delivery_types: [deliveryType(3, 'Pickup', {
        trade_radius: 3,
        trade_postcode: ['10400'],
        trade_subdistrict: ['Makkasan'],
        payment_types: [1],
        status: 0,
        is_polygon: 0,
      })],
      openings: {
        sun: [],
        mon: [{ from: '00:00', to: '00:00' }],
        tue: [],
        wed: [],
        thu: [],
        fri: [],
        sat: [],
      },
      first_open_at: '2023-03-01T00:00:00',
      supportPhoneNumber: '02-888-2222',
      storeEmail: 'store3@example.com',
      delivery_hours: '24H',
      street: 'Third St.',
      name_rider_app: 'RiderApp3',
    }),
  ];
  return { stores, storeIds: [7777, 8888, 9999], sellerId: '3' };
}

module.exports = {
  createTc01Data,
  createTc02Data,
  createTc03Data,
  createTc04Data,
  createTc06Data,
  allocateStoreIds,
  registrationData,
};
