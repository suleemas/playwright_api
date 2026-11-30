const COLORS = ['red', 'blue', 'green', 'yellow', 'black', 'white', 'pink', 'purple'];
let lastGeneratedProductId = 0;

function randomColor() {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

function randomStock(max = 1000) {
  return Math.floor(Math.random() * max) + 1;
}

function nextProductId() {
  lastGeneratedProductId += 1;
  return lastGeneratedProductId;
}

function createTc01Data() {
  const color = randomColor();
  const stock = randomStock();
  const productProperties = [{
    product_id: 7777,
    int1: 98267,
    bool1: false,
    bool2: true,
    color,
    stock,
    double1: 926.4623,
    string1: 'some string',
    Discription: 'Update one item',
  }];

  return { productProperties, expectedItems: productProperties, productIds: [7777] };
}

function createTc02Data() {
  const color = randomColor();
  const stock = randomStock();
  const productProperties = [
    {
      product_id: 6666,
      int1: 98267,
      bool1: false,
      bool2: true,
      color,
      stock,
      double1: 926.4623,
      stringEg: 'some string',
      stringTH: 'อัพเดตทั้งหมด',
      Discrition: '1Update All product',
    },
    {
      product_id: 9999,
      int1: 98267,
      bool1: false,
      bool2: true,
      color,
      stock,
      double1: 926.4623,
      string1: 'some string',
      stringTH: 'อัพเดตทั้งหมด',
      Discrition: '2Update All product',
    },
  ];

  return { productProperties, expectedItems: productProperties, productIds: [6666, 9999] };
}

function createTc03Data() {
  const color = randomColor();
  const stock = randomStock();
  const productProperties = [
    {
      product_id: 7777,
      int1: 982671,
      bool1: false,
      bool2: true,
      color,
      stock,
      double1: 926.4623,
      stringEg: 'some string',
      stringTH: 'Update บันทึกลง DB',
      Discrition: 'Update in DB',
    },
    {
      int1: 98267,
      bool1: false,
      bool2: true,
      color,
      stock,
      double1: 926.4623,
      string1: 'some string',
      stringTH: 'ไม่บันทึกลง DB',
      Discrition: 'Skip',
    },
  ];
  const expectedItems = [productProperties[0]];

  return { productProperties, expectedItems, productIds: [7777] };
}

function createTc04Data() {
  const productId = nextProductId();
  const color = randomColor();
  const stock = randomStock(10000);
  const productProperties = [
    {
      product_id: productId,
      int1: 98267,
      bool1: false,
      bool2: true,
      color,
      stock,
      double1: 926.4623,
      stringEg: 'some string',
      stringTH: 'insert บันทึกลง DB',
      Discrition: 'insert in DB',
    },
    {
      int1: 98267,
      bool1: false,
      bool2: true,
      color,
      stock,
      double1: 926.4623,
      string1: 'some string',
      stringTH: 'ไม่บันทึกลง DB',
      Discrition: 'Skip',
    },
  ];

  return { productProperties, expectedItems: [productProperties[0]], productIds: [productId] };
}

function createTc05Data() {
  const productId = nextProductId();
  const color = randomColor();
  const stock = randomStock();
  const productProperties = [{
    product_id: productId,
    int1: 98267,
    bool1: false,
    bool2: true,
    color,
    stock,
    double1: 926.4623,
    string1: 'some string',
    Discrition: 'insert one product',
  }];

  return { productProperties, expectedItems: productProperties, productIds: [productId] };
}

function createTc06Data() {
  const productId = nextProductId();
  const color = randomColor();
  const stock = randomStock();
  const sharedFields = {
    string_field: 'Hello@#$_-=+',
    thai_text: 'ทดสอบสินค้า',
    number_field: 12345,
    color,
    stock,
    float_field: 99.99,
    boolean_field: true,
    null_field: null,
    array_field: ['A', 'B', 'C'],
    object_field: { key: 'value' },
    html_field: '<div>test</div>',
  };
  const productProperties = [
    {
      product_id: 2002132,
      ...sharedFields,
      'ฟิวส์ภาษาไทย': 'อัพเดต',
    },
    {
      product_id: productId,
      brand: 'new',
      ...sharedFields,
      'ฟิวส์ภาษาไทย': 'เพิ่ม',
    },
  ];

  return {
    productProperties,
    expectedItems: productProperties,
    productIds: [2002132, productId],
  };
}

function createTc07Data() {
  const color = randomColor();
  const stock = randomStock();
  const sharedFields = {
    string_field: 'Hello@#$_-=+',
    thai_text: 'ทดสอบสินค้า',
    number_field: 12345,
    color,
    stock,
    float_field: 99.99,
    boolean_field: true,
    null_field: null,
    array_field: ['A', 'B', 'C'],
    object_field: { key: 'value' },
    html_field: '<div>test</div>',
    'ฟิวส์ภาษาไทย': 'ทดสอบ',
  };
  const productProperties = [
    { product_id: 'Type invalid', ...sharedFields },
    { product_id: 'Type invalids', brand: 'new', ...sharedFields },
  ];

  return { productProperties, productIds: ['Type invalids', 'Type invalids'] };
}

function createTc08Data() {
  const color = randomColor();
  const stock = randomStock();
  const productProperties = [
    {
      product_id: 10000,
      int1: 98267,
      bool1: false,
      bool2: true,
      color,
      stock,
      double1: 926.4623,
      stringEg: 'some string',
      stringTH: 'ไม่บันทึกลง DB',
      Discrition: 'No Update in DB',
    },
    {
      product_id: 10000,
      int1: 98267,
      bool1: false,
      bool2: true,
      color,
      stock,
      double1: 926.4623,
      string1: 'some string',
      stringTH: 'บันทึกลง DB',
      Discrition: 'Upsert DB',
    },
  ];
  const expectedItems = [productProperties[productProperties.length - 1]];

  return { productProperties, expectedItems, productIds: [10000] };
}

module.exports = {
  createTc01Data,
  createTc02Data,
  createTc03Data,
  createTc04Data,
  createTc05Data,
  createTc06Data,
  createTc07Data,
  createTc08Data,
};
