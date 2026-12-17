export const GEAR_BUSINESSES = {
  'santhi-gears': {
    name: 'Santhi Gears',
    rfqBrand: 'Shanthi Gears',
    logo: '/brands/individual/shanthi-gears.png',
  },
  'vignesh-gears': {
    name: 'Vignesh Gears',
    rfqBrand: 'Vignesh Gears',
    logo: '/brands/individual/vignessh-gears.png',
  },
};

export const getGearBusinessRoute = (brand) => {
  const normalizedBrand = String(brand || '').toLowerCase().replace(/[^a-z]/g, '');
  if (normalizedBrand === 'santhigears' || normalizedBrand === 'shanthigears') {
    return '/brands/santhi-gears';
  }
  if (normalizedBrand === 'vigneshgears' || normalizedBrand === 'vignesshgears') {
    return '/brands/vignesh-gears';
  }
  return '';
};

export const getGearBusinessKey = (brand) => {
  const route = getGearBusinessRoute(brand);
  return route ? route.split('/').pop() : '';
};
