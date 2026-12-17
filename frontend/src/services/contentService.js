import api from './api';

export const contentService = {
  // Categories
  getCategories: (params) => api.get('/categories', { params }),
  getCategoryById: (id) => api.get(`/categories/${id}`),

  // Services & Brands
  getServices: (params) => api.get('/services', { params }),
  getBrands: () => api.get('/services/brands'),
  getServiceBySlugOrId: (slugOrId) => api.get(`/services/${slugOrId}`),
  getGearBusinessPage: (businessKey) => api.get(`/business-pages/${businessKey}`),
  getPublicGearImages: (businessKey) => api.get(`/user-uploads/public/${businessKey}`),

  // Packages
  getPackagesByService: (serviceId) => api.get(`/packages/service/${serviceId}`),

  // Banners
  getActiveBanners: () => api.get('/banners/active'),

  // Testimonials & FAQs
  getTestimonials: () => api.get('/testimonials'),
  getFAQs: () => api.get('/faqs'),

  // Site Settings
  getSettings: () => api.get('/settings'),

  // Scrap Material Prices (Homepage Table)
  getScrapPrices: () => api.get('/scrap-prices'),

  // Advertisements (Active Popup)
  getActiveAdvertisement: () => api.get('/advertisements/active'),

  // Labour Insurance
  submitLabourInsurance: (data) => api.post('/labour-insurance', data),

  // Contact Enquiry
  submitEnquiry: (data) => api.post('/enquiries', data),

  // PDF Catalog
  getPdfCatalog: (params) => api.get('/pdf-catalog', { params }),
  getPdfProduct: (partNumber) => api.get(`/pdf-catalog/product/${encodeURIComponent(partNumber)}`),
};
