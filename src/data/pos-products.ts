export type HomeCategory = 'Makanan' | 'Minuman';
export type ProductCategory = HomeCategory | 'Paket Portal';
export type ProductGroup = ProductCategory;

export type ProductImageSource = number | { uri: string } | null;

export type PosProduct = {
  id: string;
  name: string;
  group: ProductGroup;
  price: number;
  image: ProductImageSource;
  stock: number;
  costPrice?: number;
  sku?: string | null;
};

// Data ini dipakai untuk tampilan dan dapat diganti dengan katalog bisnis nanti.
export const foodProducts: PosProduct[] = [
  {
    id: 'food-ayam-dada',
    name: 'Ayam Dada',
    group: 'Makanan',
    price: 18000,
    image: require('../../assets/images/products/Paha Ayam.avif'),
    stock: 1,
  },
  {
    id: 'food-sate-usus',
    name: 'Sate Usus',
    group: 'Makanan',
    price: 8000,
    image: require('../../assets/images/products/Usus.jpg'),
    stock: 10,
  },
  {
    id: 'food-sate-kulit',
    name: 'Sate Kulit',
    group: 'Makanan',
    price: 5000,
    image: require('../../assets/images/products/sate-kulit.jpg'),
    stock: 1,
  },
  {
    id: 'food-sate-ati-ampela',
    name: 'Sate Ati Ampela',
    group: 'Makanan',
    price: 5000,
    image: require('../../assets/images/products/sate ati ampela.jpg'),
    stock: 1,
  },
];

export const drinkProducts: PosProduct[] = [
  {
    id: 'drink-teh-pucuk',
    name: 'Teh Pucuk',
    group: 'Minuman',
    price: 5000,
    image: require('../../assets/images/products/Teh Pucuk.jpg'),
    stock: 19,
  },
  {
    id: 'drink-air-mineral',
    name: 'Air Mineral',
    group: 'Minuman',
    price: 4000,
    image: require('../../assets/images/products/Air Mineral.webp'),
    stock: 15,
  },
];

export const portalProducts: PosProduct[] = [
  {
    id: 'portal-1',
    name: 'Portal 1',
    group: 'Paket Portal',
    price: 25000,
    image: require('../../assets/images/products/portal-1.png'),
    stock: 19,
  },
  {
    id: 'portal-2',
    name: 'Portal 2',
    group: 'Paket Portal',
    price: 27000,
    image: require('../../assets/images/products/portal-2.png'),
    stock: 19,
  },
  {
    id: 'portal-3',
    name: 'Portal 3',
    group: 'Paket Portal',
    price: 29000,
    image: require('../../assets/images/products/portal-3.png'),
    stock: 19,
  },
  {
    id: 'portal-4',
    name: 'Portal 4',
    group: 'Paket Portal',
    price: 35000,
    image: require('../../assets/images/products/portal-4.png'),
    stock: 19,
  },
];

export const allProducts: PosProduct[] = [...foodProducts, ...drinkProducts, ...portalProducts];
