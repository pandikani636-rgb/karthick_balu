import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Layers,
  Search,
  FolderOpen,
  Package,
  BadgePercent,
  ArrowRight,
  FileText,
  RotateCcw,
  ShieldCheck,
  CheckCircle2,
  X,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  AlertCircle,
  Eye,
  FileSpreadsheet,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import api, { getAssetUrl } from '../../services/api';
import { getCatalogStreamUrl } from '../../utils/pdfUploadHelper';
import { formatCurrency, roundGstAmount, resolveCustomerDiscount } from '../../utils/formatters';
import { useLanguage } from '../../context/LanguageContext';
import { useSite } from '../../context/SiteContext';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { Spinner } from './Spinner';
import { Button } from './Button';
import { showSuccessAlert, showErrorAlert, showToast } from '../../utils/alerts';
import { contentService } from '../../services/contentService';
import { InteractivePdfDocumentViewer } from './InteractivePdfDocumentViewer';
import { getProductImageUrl } from '../../utils/productImages';
import {
  FOURTEEN_OFFICIAL_MAKES,
  INDUSTRIAL_CATEGORIES,
  matchesSectionFilter,
  compactSearchStr,
  matchesCompactSearch,
  findBestMatchedProduct,
} from '../../utils/officialBrandsData';

const BRAND_ALIAS_GROUPS = [
  ['crompton', 'cromton', 'crompton greaves', 'cg power', 'cg'],
  ['shanthi', 'santhi', 'shanthi gears', 'santhi gears'],
  ['vignesh', 'vignessh', 'vignesh gears', 'vignessh gears'],
  ['bharat bijlee', 'bharath bijili', 'bbl'],
  ['jk fenner', 'fenner'],
];

const matchesBrandWithAliases = (text, query) => {
  const t = String(text || '').toLowerCase().trim();
  const q = String(query || '').toLowerCase().trim();
  if (!t || !q) return false;
  if (t === q || t.includes(q) || (t.length >= 3 && q.includes(t))) return true;
  for (const group of BRAND_ALIAS_GROUPS) {
    if (group.some((a) => q === a || q.includes(a) || a.includes(q))) {
      if (group.some((a) => t.includes(a))) return true;
    }
  }
  return false;
};

const FALLBACK_IMAGE = 'https://cobrel.co.za/wp-content/uploads/2019/10/Classical-V-Belts-copy3.png';

/**
 * Reusable text highlighter for search matches in the scrollable catalog table
 * Supports space-less queries matching space-separated text (e.g. "A18" highlights "A 18")
 */
const HighlightText = ({ text, highlight }) => {
  const rawText = String(text ?? '');
  const q = String(highlight || '').trim();
  if (!q || !rawText) {
    return <span>{rawText}</span>;
  }

  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let regex = new RegExp(`(${escaped})`, 'gi');
  if (!regex.test(rawText)) {
    const compactChars = q.replace(/\s+/g, '');
    if (compactChars.length >= 2 && compactChars.length <= 40) {
      const pattern = compactChars
        .split('')
        .map((ch) => ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('[\\s\\-_]*');
      regex = new RegExp(`(${pattern})`, 'gi');
    }
  }

  const parts = rawText.split(regex);
  if (parts.length <= 1) {
    return <span>{rawText}</span>;
  }

  return (
    <span>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark
            key={i}
            className="bg-amber-300 text-slate-950 font-black px-1 py-0.5 rounded shadow-2xs"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </span>
  );
};

const mergeCategoryTrees = (existingCategories = [], incomingCategories = []) => {
  const catMap = new Map();

  const ingest = (cats) => {
    for (const cat of cats || []) {
      const catKey = String(cat.name || '').trim().toLowerCase();
      if (!catKey) continue;
      if (!catMap.has(catKey)) {
        catMap.set(catKey, {
          ...cat,
          subcategories: [],
          _subMap: new Map(),
        });
      }
      const targetCat = catMap.get(catKey);
      for (const sub of cat.subcategories || []) {
        const subKey = String(sub.name || '').trim().toLowerCase();
        if (!subKey) continue;
        if (!targetCat._subMap.has(subKey)) {
          const subObj = { ...sub, products: [] };
          targetCat._subMap.set(subKey, subObj);
          targetCat.subcategories.push(subObj);
        }
        const targetSub = targetCat._subMap.get(subKey);
        if (Array.isArray(sub.products) && sub.products.length > 0) {
          targetSub.products.push(...sub.products);
        }
      }
    }
  };

  ingest(existingCategories);
  ingest(incomingCategories);

  return Array.from(catMap.values()).map(({ _subMap, ...rest }) => rest);
};

export const PdfCatalogViewer = ({
  initialSearch = '',
  initialCategory = 'ALL',
  initialBrand = 'ALL',
  initialSection = 'ALL',
  initialCatalogId = '',
  hideTopSelector = false,
  onBrandSelect,
  onCategorySelect,
  onCatalogSelect,
  onSearchChange,
  onSectionChange,
  onResetAll,
  onCatalogsLoaded,
  onSectionsLoaded,
}) => {
  const { isTamil, t } = useLanguage();
  const { categories, settings } = useSite();
  const { user } = useAuth();
  const {
    cartItems,
    totalItemCount,
    cartSubtotal,
    cartTax,
    cartGrandTotal,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    openCart,
  } = useCart();

  // Catalog data from backend
  const [catalogData, setCatalogData] = useState(null);
  const [availableCatalogs, setAvailableCatalogs] = useState([]);
  const [catalogsLoaded, setCatalogsLoaded] = useState(false);
  const [selectedCatalogId, setSelectedCatalogId] = useState(initialCatalogId || '');
  const [catalogError, setCatalogError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMorePages, setLoadingMorePages] = useState(false);
  const catalogRequestRef = useRef(0);
  const skipBrandSyncRef = useRef(false);
  const lastAutoSelectQueryRef = useRef('');

  // Filter and search states
  const [activeBrand, setActiveBrand] = useState(initialBrand || 'ALL');
  const [activeCategory, setActiveCategory] = useState(initialCategory || 'ALL');
  const [activeSection, setActiveSection] = useState(initialSection || 'ALL');
  const [searchQuery, setSearchQuery] = useState(initialSearch || '');
  const [catalogSearchInput, setCatalogSearchInput] = useState(initialSearch || '');
  const [sheetSearch, setSheetSearch] = useState(initialSearch || '');

  // Pagination states for fast rendering across 24,000+ PDF items
  const [sheetPage, setSheetPage] = useState(1);
  const [leftListLimit, setLeftListLimit] = useState(150);
  const SHEET_PAGE_SIZE = 100;

  // Default to the scrollable Data Sheet view so all PDF data appears immediately in the scrollable section
  const [rightViewMode, setRightViewMode] = useState('sheet');

  // Selected product state for LEFT side display
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedProductQty, setSelectedProductQty] = useState(1);
  const [productLocalSearch, setProductLocalSearch] = useState('');

  // Quotation Submission states
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [selectedProductForQuote, setSelectedProductForQuote] = useState(null);
  const [orderQuantity, setOrderQuantity] = useState(1);
  const [orderForm, setOrderForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    email: user?.email || '',
    companyName: user?.companyName || '',
    deliveryLocation: user?.address?.city || '',
    gstin: user?.gstin || '',
    notes: '',
  });
  const [orderSubmitting, setOrderSubmitting] = useState(false);

  // Sync props when parent updates externally
  useEffect(() => {
    if (initialCatalogId !== undefined && initialCatalogId !== selectedCatalogId) {
      setSelectedCatalogId(initialCatalogId || '');
    }
  }, [initialCatalogId]);

  useEffect(() => {
    if (skipBrandSyncRef.current) {
      skipBrandSyncRef.current = false;
      return;
    }
    if (initialBrand !== undefined && initialBrand !== activeBrand) {
      setActiveBrand(initialBrand);
      if (initialBrand && initialBrand !== 'ALL') {
        const matched = availableCatalogs.find(
          (c) =>
            matchesBrandWithAliases(c.brand, initialBrand) ||
            matchesBrandWithAliases(c.fileName, initialBrand) ||
            matchesBrandWithAliases(c.title, initialBrand)
        );
        setSelectedCatalogId(matched ? String(matched._id) : '');
      } else if (!initialCatalogId) {
        setSelectedCatalogId('');
      }
    }
  }, [initialBrand, availableCatalogs, initialCatalogId]);

  useEffect(() => {
    if (initialSearch !== undefined && initialSearch !== searchQuery) {
      setSearchQuery(initialSearch);
      setCatalogSearchInput(initialSearch);
      setSheetSearch(initialSearch);
    }
  }, [initialSearch]);

  useEffect(() => {
    if (initialCategory !== undefined && initialCategory !== activeCategory) {
      setActiveCategory(initialCategory);
      if (initialCategory && initialCategory !== 'ALL' && !initialCatalogId) {
        setSelectedCatalogId('');
      }
    }
  }, [initialCategory, initialCatalogId]);

  useEffect(() => {
    if (initialSection !== undefined && initialSection !== activeSection) {
      setActiveSection(initialSection);
    }
  }, [initialSection]);

  const buildQueryParams = (extra = {}) => {
    if (selectedCatalogId) {
      return { catalogId: selectedCatalogId, ...extra };
    }
    return {
      ...(activeBrand !== 'ALL' ? { brand: activeBrand } : {}),
      ...(activeBrand === 'ALL' && activeCategory !== 'ALL' ? { category: activeCategory } : {}),
      ...extra,
    };
  };

  // Load full catalog data (and stream any remaining pages in background so ALL products are shown)
  const loadCatalogWithAllPages = async (requestId) => {
    const initialParams = buildQueryParams({ page: 1, limit: 2500 });

    const res = await api.get('/pdf-catalog', { params: initialParams });
    const catalog = res?.data?.categories ? res.data : res?.data || res;
    if (!Array.isArray(catalog?.categories)) {
      throw new Error('The public PDF catalog response is invalid.');
    }
    if (requestId !== catalogRequestRef.current) return;

    const publicCatalogs = Array.isArray(catalog.catalogs) ? catalog.catalogs : [];
    setAvailableCatalogs(publicCatalogs);
    if (onCatalogsLoaded) onCatalogsLoaded(publicCatalogs);
    setCatalogData(catalog);
    setCatalogError('');
    setCatalogsLoaded(true);
    setLoading(false);

    // If backend paginated a large catalog set, fetch remaining pages seamlessly in background
    if (catalog.pagination?.hasMore && catalog.pagination.totalPages > 1) {
      setLoadingMorePages(true);
      let accumulatedCategories = catalog.categories || [];
      try {
        for (let nextPage = 2; nextPage <= catalog.pagination.totalPages; nextPage++) {
          if (requestId !== catalogRequestRef.current) return;
          const pageRes = await api.get('/pdf-catalog', {
            params: buildQueryParams({ page: nextPage, limit: catalog.pagination.limit || 2500 }),
          });
          if (requestId !== catalogRequestRef.current) return;
          const pageCatalog = pageRes?.data?.categories ? pageRes.data : pageRes?.data || pageRes;
          if (Array.isArray(pageCatalog?.categories) && pageCatalog.categories.length > 0) {
            accumulatedCategories = mergeCategoryTrees(accumulatedCategories, pageCatalog.categories);
            setCatalogData((prev) =>
              prev ? { ...prev, categories: accumulatedCategories } : pageCatalog
            );
          }
        }
      } catch (bgErr) {
        console.warn('[Background Catalog Pages Warning]', bgErr.message);
      } finally {
        if (requestId === catalogRequestRef.current) {
          setLoadingMorePages(false);
        }
      }
    } else {
      setLoadingMorePages(false);
    }
  };

  useEffect(() => {
    const requestId = ++catalogRequestRef.current;
    setLoading(true);
    setLoadingMorePages(false);

    loadCatalogWithAllPages(requestId).catch((err) => {
      if (requestId === catalogRequestRef.current) {
        setCatalogError(err.response?.data?.message || err.message || 'Unable to load uploaded PDF catalogs.');
        console.error('[PdfCatalogViewer Error fetching backend catalog]', err);
        setCatalogsLoaded(true);
        setLoading(false);
        setLoadingMorePages(false);
      }
    });
  }, [selectedCatalogId, activeBrand, activeCategory]);

  // Determine current active brand rule
  const currentBrandRule = useMemo(() => {
    if (!activeBrand || activeBrand === 'ALL') {
      return FOURTEEN_OFFICIAL_MAKES[0];
    }
    const bLower = activeBrand.toLowerCase().trim();
    return (
      FOURTEEN_OFFICIAL_MAKES.find(
        (b) =>
          b.code.toLowerCase() === bLower ||
          b.name.toLowerCase() === bLower ||
          b.code.toLowerCase().includes(bLower) ||
          bLower.includes(b.code.toLowerCase())
      ) || FOURTEEN_OFFICIAL_MAKES[0]
    );
  }, [activeBrand]);

  // Determine which PDF URL to show on the right side (syncs to clicked product's PDF!)
  const activePdfInfo = useMemo(() => {
    const available = availableCatalogs.length ? availableCatalogs : (catalogData?.catalogs || []);
    const responseCatalogs = catalogData?.catalogs || [];
    const filteredCatalogs = responseCatalogs.length ? responseCatalogs : available;
    const brandQuery = activeBrand !== 'ALL' ? activeBrand.toLowerCase().trim() : '';
    const categoryQuery = activeCategory !== 'ALL' ? activeCategory.toLowerCase().trim() : '';

    // 1. Explicit catalogId selected
    const selectedCatalog = selectedCatalogId
      ? filteredCatalogs.find((catalog) => String(catalog._id) === String(selectedCatalogId)) ||
        available.find((catalog) => String(catalog._id) === String(selectedCatalogId))
      : null;

    // 2. Backend matchedCatalogIds (authoritative match for brand/category)
    const matchedIds = Array.isArray(catalogData?.matchedCatalogIds)
      ? catalogData.matchedCatalogIds.map(String)
      : null;

    let matchedCatalog = null;
    if (!selectedCatalog && matchedIds && matchedIds.length > 0) {
      // If user clicked a specific product, prefer that product's exact PDF if it's in matchedIds
      if (selectedProduct?.catalogId && matchedIds.includes(String(selectedProduct.catalogId))) {
        matchedCatalog = filteredCatalogs.find((c) => String(c._id) === String(selectedProduct.catalogId)) || null;
      }
      if (!matchedCatalog) {
        matchedCatalog = filteredCatalogs.find((c) => matchedIds.includes(String(c._id))) || null;
      }
    } else if (!selectedCatalog && matchedIds === null) {
      // Fallback only if matchedCatalogIds not returned
      matchedCatalog = filteredCatalogs.find((catalog) => {
        const matchesBrand =
          !brandQuery ||
          matchesBrandWithAliases(catalog.brand, brandQuery) ||
          matchesBrandWithAliases(catalog.title, brandQuery) ||
          matchesBrandWithAliases(catalog.fileName, brandQuery);
        const matchesCategory =
          !categoryQuery ||
          matchesBrandWithAliases(catalog.categoryName, categoryQuery) ||
          matchesBrandWithAliases(catalog.title, categoryQuery);
        return matchesBrand && matchesCategory;
      });
    }

    // 3. When viewing All Brands & All Categories, sync PDF info to the currently selected product's catalog
    const productCatalog =
      !selectedCatalog && !brandQuery && !categoryQuery && selectedProduct?.catalogId
        ? filteredCatalogs.find((c) => String(c._id) === String(selectedProduct.catalogId)) ||
          available.find((c) => String(c._id) === String(selectedProduct.catalogId))
        : null;

    const catalog =
      selectedCatalog ||
      productCatalog ||
      matchedCatalog ||
      (!brandQuery && !categoryQuery ? filteredCatalogs[0] || available[0] : null);

    const streamUrl = catalog?._id ? getCatalogStreamUrl(catalog._id, catalog?.fileUrl) : '';
    const finalUrl = streamUrl || (catalog?.fileUrl ? getAssetUrl(catalog.fileUrl) : '');
    const finalTitle =
      catalog?.title ||
      (brandQuery || categoryQuery ? 'PDF Not Found' : 'PDF Not Found');
    const finalFileName = catalog?.fileName || '';

    return {
      url: finalUrl,
      rawFileUrl: catalog?.fileUrl ? getAssetUrl(catalog.fileUrl) : '',
      hasPdfFile: Boolean(catalog?.hasPdfFile || catalog?.fileUrl),
      title: finalTitle,
      fileName: finalFileName,
      isBrandSpecific: Boolean(brandQuery || categoryQuery || selectedCatalogId),
      catalogId: catalog?._id || null,
      discountPercentage: catalog?.discountPercentage ?? currentBrandRule?.discountPct ?? 48,
      totalProducts: catalog?.totalProducts || 0,
    };
  }, [catalogData, availableCatalogs, selectedCatalogId, activeBrand, activeCategory, currentBrandRule, selectedProduct]);

  // All 14 Official Makes + any custom brands/catalogs uploaded in Admin Panel
  const adminAvailableBrands = useMemo(() => {
    const byBrand = new Map();
    FOURTEEN_OFFICIAL_MAKES.filter((m) => m.code !== 'ALL').forEach((m) => {
      byBrand.set(m.code.toLowerCase(), {
        code: m.code,
        name: m.name,
        discountPct: m.discountPct,
        totalProducts: 0,
        hasPdf: false,
      });
    });

    (availableCatalogs || []).forEach((cat) => {
      const rawBrand = String(cat.brand || '').trim();
      const label = rawBrand && rawBrand.toLowerCase() !== 'general' ? rawBrand : (cat.title || cat.fileName || 'Custom PDF');
      const key = label.toLowerCase();
      const matchedMake = FOURTEEN_OFFICIAL_MAKES.find(
        (m) => m.code !== 'ALL' && (m.code.toLowerCase() === key || m.name.toLowerCase() === key)
      );
      const mapKey = matchedMake ? matchedMake.code.toLowerCase() : key;
      const existing = byBrand.get(mapKey);
      byBrand.set(mapKey, {
        code: matchedMake ? matchedMake.code : label,
        name: matchedMake ? matchedMake.name : label,
        discountPct: cat.discountPercentage ?? existing?.discountPct ?? 48,
        totalProducts: (existing?.totalProducts || 0) + (cat.totalProducts || 0),
        hasPdf: true,
      });
    });

    const list = Array.from(byBrand.values());
    const uploadedCount = (availableCatalogs || []).length;
    return [
      {
        code: 'ALL',
        name: `All PDFs (${uploadedCount})`,
        discountPct: 48,
        hasPdf: uploadedCount > 0,
      },
      ...list,
    ];
  }, [availableCatalogs]);

  // Extract products strictly from admin-uploaded PDF catalogs (no hardcoded fallback products)
  const availableProducts = useMemo(() => {
    if (catalogsLoaded && catalogData?.pdfFound === false) {
      return [];
    }
    const sourceCategories = catalogData?.categories || [];
    const brandByCatalogId = new Map(
      (catalogData?.catalogs || []).map((catalog) => [String(catalog._id), catalog.brand || ''])
    );
    const titleByCatalogId = new Map(
      (catalogData?.catalogs || []).map((catalog) => [String(catalog._id), catalog.title || catalog.fileName || ''])
    );
    const discountByCatalogId = new Map(
      (catalogData?.catalogs || []).map((catalog) => [String(catalog._id), catalog.discountPercentage])
    );
    const brandQuery = selectedCatalogId || activeBrand === 'ALL' ? '' : activeBrand.toLowerCase().trim();
    const query = productLocalSearch.trim().toLowerCase();
    const products = [];

    sourceCategories.forEach((category) => {
      (category.subcategories || []).forEach((subcategory) => {
        (subcategory.products || []).forEach((product, index) => {
          const partNumber = String(product.partNumber || product._id || `${category.name}-${subcategory.name}-${index}`).trim();
          const name = String(product.name || partNumber).trim();
          if (!name) return;

          const catalogIdStr = String(product.catalogId || '');
          const brand = String(
            product.brand || brandByCatalogId.get(catalogIdStr) || category.brand || ''
          ).trim();
          const categoryName = String(product.categoryName || category.name || '').trim();
          const section = String(product.section || product.subcategoryName || subcategory.name || '').trim();
          const matchesBrand =
            !brandQuery ||
            matchesBrandWithAliases(brand, brandQuery) ||
            (catalogData?.matchedCatalogIds || []).map(String).includes(catalogIdStr);

          const catalogDisc = discountByCatalogId.get(catalogIdStr);
          const baseDiscountPct =
            product.discountPercentage !== undefined && product.discountPercentage !== null
              ? Number(product.discountPercentage)
              : catalogDisc !== undefined && catalogDisc !== null
              ? Number(catalogDisc)
              : currentBrandRule?.discountPct ?? 0;
          const discountPct = resolveCustomerDiscount(
            user,
            brand || categoryName || activeBrand,
            baseDiscountPct
          );
          const hasCustomerOverride =
            user &&
            (user.isNonDiscount ||
              (Array.isArray(user.categoryDiscounts) && user.categoryDiscounts.length > 0) ||
              Number(user.customDiscountPercentage) > 0);
          const mrpVal = Number(product.mrp) || Number(product.price) || Number(product.wholesalePrice) || 0;
          const wholesaleVal = hasCustomerOverride && mrpVal > 0
            ? roundGstAmount(mrpVal * (1 - discountPct / 100))
            : Number(product.wholesalePrice) ||
              Number(product.price) ||
              (mrpVal > 0 ? roundGstAmount(mrpVal * (1 - discountPct / 100)) : 0);

          const normalized = {
            ...product,
            _rowUid: `${catalogIdStr}-${category.name || 'cat'}-${subcategory.name || 'sub'}-${index}-${partNumber}`,
            partNumber,
            name,
            brand: brand || (activeBrand !== 'ALL' ? activeBrand : ''),
            categoryName,
            section,
            catalogTitle: titleByCatalogId.get(catalogIdStr) || '',
            dimensions: product.dimensions || '',
            mrp: mrpVal,
            discountPercentage: discountPct,
            wholesalePrice: wholesaleVal,
            image: product.image || subcategory.image || category.image || currentBrandRule.image || FALLBACK_IMAGE,
            specifications: product.specifications || product.description || '',
          };

          if (
            matchesBrand &&
            (!activeSection || activeSection === 'ALL' || activeSection === 'All Sections' || matchesSectionFilter(normalized, activeSection)) &&
            (!query || matchesCompactSearch([partNumber, name, normalized.brand, normalized.specifications, normalized.dimensions], query))
          ) {
            products.push(normalized);
          }
        });
      });
    });

    return products;
  }, [catalogData, catalogsLoaded, activeBrand, activeSection, currentBrandRule, productLocalSearch, selectedCatalogId, user]);

  // Filtered products specifically for the Right-Side Master Sheet (supports space-less search)
  const sheetFilteredProducts = useMemo(() => {
    if (!sheetSearch.trim()) {
      return availableProducts;
    }
    return availableProducts.filter((p) =>
      matchesCompactSearch(
        [p.partNumber, p.name, p.brand, p.specifications, p.dimensions, p.section, p.categoryName],
        sheetSearch
      )
    );
  }, [availableProducts, sheetSearch]);

  // Reset pagination when filter/search changes
  useEffect(() => {
    setSheetPage(1);
    setLeftListLimit(150);
  }, [activeBrand, activeCategory, activeSection, selectedCatalogId, sheetSearch, productLocalSearch]);

  const totalSheetPages = Math.max(1, Math.ceil(sheetFilteredProducts.length / SHEET_PAGE_SIZE));
  const safeSheetPage = Math.min(sheetPage, totalSheetPages);
  const paginatedSheetProducts = useMemo(() => {
    const start = (safeSheetPage - 1) * SHEET_PAGE_SIZE;
    return sheetFilteredProducts.slice(start, start + SHEET_PAGE_SIZE);
  }, [sheetFilteredProducts, safeSheetPage]);

  // True whenever Admin has not added any PDF for the selected category/brand/catalog
  const isPdfNotFound = useMemo(() => {
    if (!catalogsLoaded || loading) return false;
    if (availableCatalogs.length === 0) return true;
    if (catalogData?.pdfFound === false) return true;
    if ((activeBrand !== 'ALL' || activeCategory !== 'ALL' || selectedCatalogId) && !activePdfInfo.catalogId && availableProducts.length === 0) {
      return true;
    }
    return false;
  }, [catalogsLoaded, loading, availableCatalogs.length, catalogData?.pdfFound, activeBrand, activeCategory, selectedCatalogId, activePdfInfo.catalogId, availableProducts.length]);

  // Auto-select best matched product whenever searching (even without spaces!) or when catalog/filter changes
  useEffect(() => {
    const activeSearchTerm = sheetSearch.trim() || productLocalSearch.trim();
    const isSameProduct = (a, b) => {
      if (!a || !b) return false;
      if (a._rowUid && b._rowUid) return a._rowUid === b._rowUid;
      return (
        a.partNumber === b.partNumber &&
        String(a.catalogId || '') === String(b.catalogId || '') &&
        String(a.dimensions || '') === String(b.dimensions || '')
      );
    };

    if (activeSearchTerm && sheetFilteredProducts.length > 0) {
      const selectedStillInFiltered = selectedProduct && sheetFilteredProducts.some((p) => isSameProduct(p, selectedProduct));
      if (activeSearchTerm !== lastAutoSelectQueryRef.current || !selectedStillInFiltered) {
        const bestMatch = findBestMatchedProduct(sheetFilteredProducts, activeSearchTerm) || sheetFilteredProducts[0];
        lastAutoSelectQueryRef.current = activeSearchTerm;
        setSelectedProduct(bestMatch);
        setSelectedProductQty(1);
        const matchIdx = sheetFilteredProducts.indexOf(bestMatch);
        if (matchIdx >= 0) {
          setSheetPage(Math.floor(matchIdx / SHEET_PAGE_SIZE) + 1);
        }
      }
      return;
    }

    if (!activeSearchTerm) {
      lastAutoSelectQueryRef.current = '';
      if (availableProducts.length > 0) {
        if (!selectedProduct || !availableProducts.some((p) => isSameProduct(p, selectedProduct))) {
          setSelectedProduct(availableProducts[0]);
          setSelectedProductQty(1);
        }
      } else {
        setSelectedProduct(null);
      }
    } else if (sheetFilteredProducts.length === 0 && availableProducts.length === 0) {
      setSelectedProduct(null);
    }
  }, [availableProducts, sheetFilteredProducts, sheetSearch, productLocalSearch]);

  // When a product is clicked/selected from the master sheet:
  const handleSelectProduct = (product) => {
    if (!product) return;
    setSelectedProduct(product);
    setSelectedProductQty(1);
    showToast(`Selected ${product.partNumber} — loaded on the right side`);
  };

  // Switch view to show ALL products inside the selected product's PDF
  const handleOpenProductPdf = (catalogIdToOpen) => {
    if (!catalogIdToOpen) return;
    const targetCatalog = availableCatalogs.find((c) => String(c._id) === String(catalogIdToOpen));
    skipBrandSyncRef.current = true;
    setSelectedCatalogId(String(catalogIdToOpen));
    setActiveBrand('ALL');
    setActiveCategory('ALL');
    setActiveSection('ALL');
    setSheetSearch('');
    setProductLocalSearch('');
    setSheetPage(1);
    if (onCatalogSelect) onCatalogSelect(String(catalogIdToOpen), targetCatalog);
    if (onSearchChange) onSearchChange('');
    showToast(`Showing all products from "${targetCatalog?.title || 'Selected PDF'}"`);
  };

  // Cart Add Handler - dispatches to global CartContext
  const handleAddToCart = (product, qty = 1) => {
    if (!product) return;
    addToCart(product, qty);
  };

  // Generate Quotation Modal submit
  const handleGenerateQuotationSubmit = async (e) => {
    e.preventDefault();
    if (!orderForm.name || !orderForm.phone) {
      showErrorAlert('Missing Information', 'Please provide your full name and contact phone number.');
      return;
    }

    let itemsToQuote = [];
    if (selectedProductForQuote) {
      const mrp = Number(selectedProductForQuote.mrp) || 1000;
      const disc = Number(selectedProductForQuote.discountPercentage) || 48;
      const rate = selectedProductForQuote.wholesalePrice || Math.round(mrp * (1 - disc / 100));
      const qty = orderQuantity || 1;
      itemsToQuote = [
        {
          category: selectedProductForQuote.categoryName || selectedProductForQuote.brand || 'Industrial Parts',
          brand: selectedProductForQuote.brand || '',
          image: getProductImageUrl(selectedProductForQuote),
          partNumber: selectedProductForQuote.partNumber,
          name: selectedProductForQuote.name,
          description: selectedProductForQuote.name || selectedProductForQuote.partNumber,
          hsn: '8482',
          quantity: qty,
          mrp,
          discountPercentage: disc,
          rate,
          amount: rate * qty,
        },
      ];
    } else if (cartItems.length > 0) {
      itemsToQuote = cartItems;
    } else if (selectedProduct) {
      const mrp = Number(selectedProduct.mrp) || 1000;
      const disc = Number(selectedProduct.discountPercentage) || 48;
      const rate = selectedProduct.wholesalePrice || Math.round(mrp * (1 - disc / 100));
      const qty = selectedProductQty || 1;
      itemsToQuote = [
        {
          category: selectedProduct.categoryName || selectedProduct.brand || 'Industrial Parts',
          brand: selectedProduct.brand || '',
          image: getProductImageUrl(selectedProduct),
          partNumber: selectedProduct.partNumber,
          name: selectedProduct.name,
          description: selectedProduct.name || selectedProduct.partNumber,
          hsn: '8482',
          quantity: qty,
          mrp,
          discountPercentage: disc,
          rate,
          amount: rate * qty,
        },
      ];
    }

    if (itemsToQuote.length === 0) {
      showErrorAlert('Empty Quotation', 'Please select a product or add items to your quotation cart.');
      return;
    }

    setOrderSubmitting(true);
    try {
      const subtotal = itemsToQuote.reduce((acc, it) => acc + (it.amount || 0), 0);
      const taxRate = 18;
      const taxAmount = roundGstAmount(subtotal * 0.18);
      const totalAmount = roundGstAmount(subtotal + taxAmount);

      const payload = {
        name: orderForm.name,
        phone: orderForm.phone,
        email: orderForm.email,
        subject: 'Quotation Request',
        message: `Official B2B Quotation generated from PDF Price List.\nBrand: ${activeBrand}\nDelivery City: ${orderForm.deliveryLocation}\nNotes: ${orderForm.notes || 'None'}`,
        enquiryType: 'rfq',
        companyName: orderForm.companyName,
        deliveryLocation: orderForm.deliveryLocation,
        gstin: orderForm.gstin,
        brand: itemsToQuote[0]?.category || activeBrand || 'Industrial Spares',
        partNumber: itemsToQuote.map((it) => it.partNumber).join(', '),
        quantity: itemsToQuote.reduce((acc, it) => acc + (it.quantity || 1), 0),
        targetPrice: subtotal,
        approvedPrice: totalAmount,
        items: itemsToQuote,
        subtotal,
        taxRate,
        taxAmount,
        totalAmount,
        paymentTerms: '7 DAYS CREDIT',
        deliveryTerms: orderForm.deliveryLocation ? `DOORSTEP TO ${orderForm.deliveryLocation.toUpperCase()}` : 'SELF TO SRIVIL',
      };

      const res = await contentService.submitEnquiry(payload);
      if (res.success) {
        setIsOrderModalOpen(false);
        showToast('Quotation request submitted for Admin approval. You can view it on your profile after approval.');
      }
    } catch (err) {
      showErrorAlert('Quotation Submission Failed', err.response?.data?.message || err.message);
    } finally {
      setOrderSubmitting(false);
    }
  };

  const inferMakeFromText = (text = '') => {
    const tLower = String(text || '').toLowerCase().trim();
    if (!tLower) return null;
    return (
      FOURTEEN_OFFICIAL_MAKES.find(
        (m) =>
          m.code !== 'ALL' &&
          (tLower === m.code.toLowerCase() ||
            tLower === m.name.toLowerCase() ||
            tLower.includes(m.code.toLowerCase()) ||
            tLower.includes(m.name.toLowerCase()))
      ) || null
    );
  };

  // Sections belonging strictly to the currently loaded admin-uploaded PDF catalog(s)
  const currentSections = useMemo(() => {
    const extractedSections = [];
    const seen = new Set();
    const sourceCategories = catalogData?.categories || [];

    sourceCategories.forEach((cat) => {
      (cat.subcategories || []).forEach((sub) => {
        const name = String(sub.name || '').trim();
        if (name && !seen.has(name.toLowerCase())) {
          seen.add(name.toLowerCase());
          extractedSections.push(name);
        }
      });
    });

    if (extractedSections.length > 0) {
      return ['All Sections', ...extractedSections];
    }

    return [];
  }, [catalogData]);

  useEffect(() => {
    if (onSectionsLoaded) onSectionsLoaded(currentSections);
  }, [currentSections, onSectionsLoaded]);

  const handleCatalogButtonClick = (brandCode, catalogId = null) => {
    const inferredMake = inferMakeFromText(brandCode);
    const resolvedBrand = inferredMake ? inferredMake.code : brandCode;

    skipBrandSyncRef.current = true;
    setActiveBrand(resolvedBrand);
    setActiveCategory('ALL');
    setActiveSection('ALL');
    setRightViewMode('sheet');
    if (onBrandSelect) onBrandSelect(resolvedBrand);
    if (onSectionChange) onSectionChange('ALL');

    if (catalogId) {
      setSelectedCatalogId(String(catalogId));
    } else if (resolvedBrand === 'ALL') {
      setSelectedCatalogId('');
    } else {
      const q = resolvedBrand.toLowerCase().trim();
      const matched = availableCatalogs.find((c) => {
        const b = (c.brand || '').toLowerCase().trim();
        const fn = (c.fileName || '').toLowerCase().trim();
        const t = (c.title || '').toLowerCase().trim();
        return (
          (b && (b === q || b.includes(q) || q.includes(b))) ||
          (fn && fn.includes(q)) ||
          (t && t.includes(q))
        );
      });
      if (matched) {
        setSelectedCatalogId(String(matched._id));
      } else {
        setSelectedCatalogId('');
      }
    }
    setSheetSearch('');
    setProductLocalSearch('');
  };

  const handleCatalogAutoSearch = (e) => {
    if (e) e.preventDefault();
    const rawQuery = catalogSearchInput.trim();
    const qLower = rawQuery.toLowerCase();
    const qCompact = compactSearchStr(rawQuery);

    if (!rawQuery) {
      handleCatalogButtonClick('ALL');
      setCatalogSearchInput('');
      setSheetSearch('');
      if (onSearchChange) onSearchChange('');
      return;
    }

    // 1. Direct match with one of the 14 Official Makes / Brands (space-insensitive, exact/prefix of brand only so "SKF6205" isn't truncated to "SKF")
    const matchedMake = FOURTEEN_OFFICIAL_MAKES.find((m) => {
      if (m.code === 'ALL') return false;
      const codeC = compactSearchStr(m.code);
      const nameC = compactSearchStr(m.name);
      return (
        codeC === qCompact ||
        nameC === qCompact ||
        (qCompact.length >= 3 && (codeC.includes(qCompact) || nameC.includes(qCompact)))
      );
    });

    if (matchedMake) {
      handleCatalogButtonClick(matchedMake.code);
      setSheetSearch('');
      showToast(`Selected ${matchedMake.name} (${matchedMake.category})`);
      return;
    }

    // 2. Match with an Industrial Category (Bearings, Belts, Pulleys, Chains, Motors, Gears)
    const matchedCat = INDUSTRIAL_CATEGORIES.find((c) => {
      if (c.id === 'ALL') return false;
      const idCompact = compactSearchStr(c.id);
      const singularId = idCompact.endsWith('s') ? idCompact.slice(0, -1) : idCompact;
      return (
        idCompact === qCompact ||
        singularId === qCompact ||
        compactSearchStr(c.name).includes(qCompact) ||
        compactSearchStr(c.label).includes(qCompact) ||
        qCompact.includes(singularId)
      );
    });

    if (matchedCat) {
      skipBrandSyncRef.current = true;
      setActiveCategory(matchedCat.id);
      setActiveBrand(matchedCat.defaultBrand || 'ALL');
      setActiveSection('ALL');
      if (onBrandSelect) onBrandSelect(matchedCat.defaultBrand || 'ALL');
      if (onSectionChange) onSectionChange('ALL');

      const matchingCatalog = availableCatalogs.find((c) =>
        matchesCompactSearch([c.title, c.fileName, c.brand, c.categoryName], matchedCat.id.replace(/s$/, '')) ||
        (matchedCat.defaultBrand && matchesCompactSearch([c.title, c.fileName, c.brand], matchedCat.defaultBrand))
      );
      setSelectedCatalogId(matchingCatalog ? String(matchingCatalog._id) : '');
      setSheetSearch('');
      showToast(`Selected category: ${matchedCat.name}`);
      return;
    }

    // 3. Match with an uploaded PDF catalog title or filename
    const matchedPdf = availableCatalogs.find((c) =>
      matchesCompactSearch([c.title, c.fileName, c.brand, c.categoryName], rawQuery)
    );

    if (matchedPdf) {
      const inferred = inferMakeFromText(`${matchedPdf.brand || ''} ${matchedPdf.title || ''} ${matchedPdf.fileName || ''}`);
      handleCatalogButtonClick(inferred?.code || matchedPdf.brand || matchedPdf.title, matchedPdf._id);
      setSheetSearch('');
      showToast(`Selected catalog: ${matchedPdf.title || matchedPdf.fileName}`);
      return;
    }

    // 4. Match with a Section name inside currently loaded or available PDF catalogs
    let matchedPdfForSection = null;
    let matchedSectionName = null;
    for (const cat of availableCatalogs) {
      for (const c of cat.categories || []) {
        for (const sub of c.subcategories || []) {
          if (sub.name && matchesCompactSearch(sub.name, rawQuery)) {
            matchedPdfForSection = cat;
            matchedSectionName = sub.name;
            break;
          }
        }
        if (matchedSectionName) break;
      }
      if (matchedSectionName) break;
    }

    if (!matchedSectionName) {
      const matchedSec = currentSections.find(
        (s) => s !== 'All Sections' && matchesCompactSearch(s, rawQuery)
      );
      if (matchedSec) {
        setActiveSection(matchedSec);
        if (onSectionChange) onSectionChange(matchedSec);
        showToast(`Selected section: ${matchedSec}`);
        return;
      }
    }

    if (matchedPdfForSection && matchedSectionName) {
      handleCatalogButtonClick(matchedPdfForSection.brand || 'ALL', matchedPdfForSection._id);
      setActiveSection(matchedSectionName);
      if (onSectionChange) onSectionChange(matchedSectionName);
      showToast(`Selected ${matchedPdfForSection.title || matchedPdfForSection.brand} → ${matchedSectionName}`);
      return;
    }

    // 5. Match with a Part Number or Product Name across loaded products (space-insensitive, prefers exact match!)
    let matchedProd = findBestMatchedProduct(availableProducts, rawQuery);
    let matchedProdCatalogId = matchedProd?.catalogId ? String(matchedProd.catalogId) : '';

    if (!matchedProd) {
      for (const cat of availableCatalogs) {
        for (const c of cat.categories || []) {
          for (const sub of c.subcategories || []) {
            const found = findBestMatchedProduct(sub.products || [], rawQuery);
            if (found) {
              matchedProd = found;
              matchedProdCatalogId = String(cat._id);
              break;
            }
          }
          if (matchedProd) break;
        }
        if (matchedProd) break;
      }
    }

    if (matchedProd) {
      lastAutoSelectQueryRef.current = rawQuery;
      setSheetSearch(rawQuery);
      setSelectedProduct({
        ...matchedProd,
        brand: matchedProd.brand || 'General',
        discountPercentage:
          matchedProd.discountPercentage !== undefined && matchedProd.discountPercentage !== null
            ? Number(matchedProd.discountPercentage)
            : 48,
        wholesalePrice: Number(matchedProd.wholesalePrice) || Number(matchedProd.mrp) || 0,
      });
      setSelectedProductQty(1);
      if (onSearchChange) onSearchChange(rawQuery);
      showToast(`Selected "${matchedProd.partNumber || matchedProd.name}"`);
      return;
    }

    // Otherwise apply text search across current catalog view
    setSheetSearch(rawQuery);
    if (onSearchChange) onSearchChange(rawQuery);
  };

  // Price calculations for active selected product
  const mrp = Number(selectedProduct?.mrp) || 0;
  const discountPct = selectedProduct
    ? selectedProduct.discountPercentage !== undefined && selectedProduct.discountPercentage !== null
      ? Number(selectedProduct.discountPercentage)
      : currentBrandRule?.discountPct ?? 0
    : 0;
  const discountAmount = Math.round((mrp * discountPct) / 100);
  const netWholesalePrice = selectedProduct
    ? selectedProduct.wholesalePrice || Math.max(0, mrp - discountAmount)
    : 0;

  // Line item multiplication on quantity change (GST rounded to nearest whole rupee: >= .5 up, < .5 floor):
  const lineSubtotal = Math.round(netWholesalePrice * selectedProductQty * 100) / 100;
  const lineTax = roundGstAmount(lineSubtotal * 0.18);
  const lineGrandTotal = roundGstAmount(lineSubtotal + lineTax);

  const handleResetFiltersInternal = () => {
    setCatalogSearchInput('');
    handleCatalogButtonClick('ALL');
    setSheetSearch('');
    if (onSearchChange) onSearchChange('');
    if (onResetAll) onResetAll();
  };

  const activeSelectionLabel =
    selectedCatalogId
      ? availableCatalogs.find((c) => String(c._id) === String(selectedCatalogId))?.title || 'Selected PDF'
      : activeBrand && activeBrand !== 'ALL'
      ? activeBrand
      : activeCategory && activeCategory !== 'ALL'
      ? INDUSTRIAL_CATEGORIES.find((c) => c.id.toLowerCase() === activeCategory.toLowerCase())?.name || activeCategory
      : 'All Products';

  return (
    <div className="space-y-6">
      {/* 1. BRAND, CATEGORY & PDF SELECTION BUTTONS (Shown when standalone, hidden when ServicesPage renders unified selector) */}
      {!hideTopSelector && (
      <section className="bg-[#1a2d5e] rounded-3xl p-5 sm:p-6 border border-blue-900/60 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="text-xs sm:text-sm font-black text-amber-400 uppercase tracking-wider">
              AUTHORIZED MANUFACTURER PDF CATALOGS (CLICK ANY TO DISPLAY DATA):
            </h2>
          </div>
          <span className="text-xs text-blue-200 font-mono truncate">
            {activePdfInfo.fileName || activeSelectionLabel}
          </span>
        </div>

        {/* Auto-Select Category / Brand / Product Search Bar */}
        <form onSubmit={handleCatalogAutoSearch} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={catalogSearchInput}
              onChange={(e) => {
                const val = e.target.value;
                setCatalogSearchInput(val);
                setSheetSearch(val);
                if (onSearchChange) onSearchChange(val);
              }}
              placeholder="Search brand, product category, section, or part # (e.g. PIX, Bearings, Belts, SKF, A 44, 6405)..."
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 text-xs sm:text-sm font-semibold border border-blue-300/60 focus:outline-none focus:ring-2 focus:ring-amber-400 shadow-sm"
            />
            {catalogSearchInput && (
              <button
                type="button"
                onClick={() => {
                  setCatalogSearchInput('');
                  setSheetSearch('');
                  if (onSearchChange) onSearchChange('');
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm shadow-md transition-all cursor-pointer active:scale-95"
            >
              <Search className="w-4 h-4" />
              <span>Search</span>
            </button>
            {(activeBrand !== 'ALL' || activeCategory !== 'ALL' || activeSection !== 'ALL' || selectedCatalogId || sheetSearch || catalogSearchInput) && (
              <button
                type="button"
                onClick={handleResetFiltersInternal}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-300 border border-white/15 font-bold text-xs transition-all cursor-pointer"
                title="Reset all filters"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </form>

        {catalogError && (
          <p role="alert" className="rounded-xl border border-rose-400/40 bg-rose-950/60 px-3 py-2 text-xs font-semibold text-rose-200">
            {catalogError}
          </p>
        )}

        {/* Brand Selection Grid */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-blue-200">
              Official Brands &amp; Wholesale Discounts:
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {adminAvailableBrands.map((make) => {
              const isSelected = !selectedCatalogId && activeBrand.toLowerCase() === make.code.toLowerCase();
              return (
                <button
                  key={make.code}
                  type="button"
                  onClick={() => handleCatalogButtonClick(make.code)}
                  className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center justify-between gap-1.5 cursor-pointer text-left ${
                    isSelected
                      ? 'bg-amber-400 text-slate-950 shadow-lg ring-2 ring-amber-300'
                      : 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
                  }`}
                >
                  <span className="truncate">{make.name}</span>
                  {make.code !== 'ALL' && make.discountPct !== undefined && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-black shrink-0 whitespace-nowrap ${
                        isSelected ? 'bg-slate-950 text-amber-400' : 'bg-amber-400/20 text-amber-300'
                      }`}
                    >
                      {make.discountPct}% OFF
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Shortcuts Row */}
        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[11px] font-bold text-blue-200 uppercase tracking-wider flex items-center gap-1.5 mr-1">
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            <span>Product Categories:</span>
          </span>
          {INDUSTRIAL_CATEGORIES.map((cat) => {
            const isCatActive = activeCategory.toLowerCase() === cat.id.toLowerCase();
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  skipBrandSyncRef.current = true;
                  setSelectedCatalogId('');
                  setActiveBrand('ALL');
                  setActiveCategory(cat.id);
                  setActiveSection('ALL');
                  if (onCategorySelect) onCategorySelect(cat.id);
                  if (onBrandSelect) onBrandSelect('ALL');
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  isCatActive
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'bg-white/5 hover:bg-white/15 text-slate-200 border border-white/10'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </section>
      )}

      {/* 2-COLUMN MAIN LAYOUT:
          LEFT (7 cols): Master PDF Catalog Data Sheet / Canvas Viewer
          RIGHT (5 cols): Active Selected Product Card + Add to Cart + Quotation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (7 Cols): MASTER PDF CATALOG DATA SHEET & INTERACTIVE VIEWER */}
        <div className="lg:col-span-7 space-y-4">
          
          {/* Main Card Container - Clean Professional Light Theme */}
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden flex flex-col text-slate-900">
            
            {/* Top Navigation & View Switcher Bar */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-blue-500/40">
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="w-10 h-10 rounded-xl bg-white/20 border border-white/30 text-amber-300 flex items-center justify-center shrink-0 shadow-xs">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (activePdfInfo.url) setRightViewMode('canvas');
                  }}
                  disabled={!activePdfInfo.url}
                  className="text-left truncate cursor-pointer group disabled:cursor-default"
                  title={activePdfInfo.url ? 'Click to open Original PDF viewer' : activePdfInfo.title}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider bg-white/20 text-white border border-white/30 px-2 py-0.5 rounded-full">
                      Official Manufacturer Catalog
                    </span>
                    {activeBrand && activeBrand !== 'ALL' && (
                      <span className="text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full shadow-xs">
                        {activeBrand}
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-white group-hover:text-amber-300 transition-colors truncate mt-0.5">
                    {activePdfInfo.title}
                  </h3>
                  <p className="text-[11px] text-blue-100 font-mono truncate underline-offset-2 group-hover:underline">
                    {activePdfInfo.fileName || (activePdfInfo.url ? 'Click to view PDF' : '')}
                  </p>
                </button>
              </div>

              {/* View Switcher Toggle: Clickable Data Sheet & Original PDF */}
              <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
                <div className="flex items-center bg-white/10 rounded-xl border border-white/20 p-1">
                  <button
                    type="button"
                    onClick={() => setRightViewMode('sheet')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                      rightViewMode === 'sheet'
                        ? 'bg-amber-400 text-slate-950 shadow-sm'
                        : 'text-white hover:bg-white/15'
                    }`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Data Sheet</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightViewMode('canvas')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                      rightViewMode === 'canvas'
                        ? 'bg-amber-400 text-slate-950 shadow-sm'
                        : 'text-white hover:bg-white/15'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Original PDF</span>
                  </button>
                </div>
                {activePdfInfo.url && (
                  <a
                    href={getCatalogStreamUrl(activePdfInfo.catalogId, activePdfInfo.rawFileUrl || activePdfInfo.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs inline-flex items-center gap-1.5 transition-all"
                    title="Open original PDF in full view"
                  >
                    <Eye className="w-3.5 h-3.5 text-amber-300" />
                    <span>Open PDF</span>
                  </a>
                )}
              </div>
            </div>

            {/* Dynamic Section PDF Selector Bar (only PDFs uploaded by Admin matching current section) */}
            {(() => {
              const matchedIds = Array.isArray(catalogData?.matchedCatalogIds)
                ? catalogData.matchedCatalogIds.map(String)
                : null;
              const sectionPdfs = (availableCatalogs || []).filter((c) => {
                if (!c?._id && !c?.fileUrl) return false;
                if (activeBrand === 'ALL' && activeCategory === 'ALL') return true;
                if (matchedIds && matchedIds.length > 0) return matchedIds.includes(String(c._id));
                const qB = activeBrand !== 'ALL' ? activeBrand.toLowerCase().trim() : '';
                const qC = activeCategory !== 'ALL' ? activeCategory.toLowerCase().trim() : '';
                const b = String(c.brand || '').toLowerCase();
                const cat = String(c.categoryName || '').toLowerCase();
                const title = String(c.title || '').toLowerCase();
                if (!qB || matchesBrandWithAliases(b, qB) || matchesBrandWithAliases(title, qB) || matchesBrandWithAliases(c.fileName, qB)) {
                  if (!qC || matchesBrandWithAliases(cat, qC) || matchesBrandWithAliases(title, qC)) return true;
                }
                return false;
              });
              if (sectionPdfs.length === 0) return null;
              return (
                <div className="px-3 sm:px-4 py-2.5 bg-blue-50/70 border-b border-blue-100 flex items-center gap-2 overflow-x-auto">
                  <span className="text-[10px] font-black uppercase tracking-wider text-navy shrink-0 flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-primary" />
                    <span>PDFs ({sectionPdfs.length}):</span>
                  </span>
                  {sectionPdfs.map((cat) => {
                    const isActivePdf = String(activePdfInfo.catalogId || '') === String(cat._id);
                    return (
                      <button
                        key={cat._id}
                        type="button"
                        onClick={() => {
                          handleOpenProductPdf(cat._id);
                          setRightViewMode('canvas');
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer border inline-flex items-center gap-1 ${
                          isActivePdf
                            ? 'bg-primary text-white border-primary shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-primary hover:text-primary'
                        }`}
                        title={`Click to view PDF: ${cat.title || cat.fileName}`}
                      >
                        <FileText className="w-3 h-3 shrink-0" />
                        <span>{cat.title || cat.fileName}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })()}

            {/* In-Document Search Box (Light Theme with Search Highlighting) */}
            <div className="bg-slate-50 p-3 sm:p-4 border-b border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-primary absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder={`Search in catalog data (e.g. ${activeBrand !== 'ALL' ? activeBrand : 'Diamond'}, 08B-1, 6405, 1LE7, C-98)...`}
                  value={sheetSearch}
                  onChange={(e) => {
                    setSheetSearch(e.target.value);
                    if (onSearchChange) onSearchChange(e.target.value);
                  }}
                  className="w-full pl-10 pr-24 py-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary shadow-xs"
                />
                {sheetSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setSheetSearch('');
                      if (onSearchChange) onSearchChange('');
                    }}
                    className="absolute right-3 top-2.5 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {loadingMorePages && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary bg-blue-50 px-2.5 py-1.5 rounded-xl border border-blue-200">
                    <Spinner size="xs" />
                    <span>Loading all PDF items...</span>
                  </span>
                )}
                <span className="text-xs font-bold text-slate-700 font-mono bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-2xs">
                  {sheetFilteredProducts.length} Product{sheetFilteredProducts.length !== 1 ? 's' : ''} in Catalog
                </span>
              </div>
            </div>

            {/* VIEW 1: MASTER PDF CATALOG DATA SHEET (Clean Light Theme with Highlighting) */}
            {rightViewMode === 'sheet' && (
              <div className="relative flex-1 flex flex-col overflow-hidden bg-white">
                {/* Information Header Banner */}
                <div className="bg-blue-50/90 p-2.5 px-4 border-b border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <span className="font-extrabold text-blue-900 flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>Click ANY row to load on Right Side or click &quot;+ Add&quot; to add to cart:</span>
                  </span>
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {selectedCatalogId && (
                      <button
                        type="button"
                        onClick={handleResetFiltersInternal}
                        className="text-[10px] font-black uppercase tracking-wider bg-blue-700 hover:bg-blue-800 text-white px-2.5 py-0.5 rounded-full shadow-xs cursor-pointer"
                      >
                        Show All PDFs
                      </button>
                    )}
                    {activeSection && activeSection !== 'ALL' && activeSection !== 'All Sections' && (
                      <span className="text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-full shadow-xs">
                        {activeSection}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-500 hidden sm:inline">
                      Official Engineering Schedule
                    </span>
                  </div>
                </div>

                {/* Full Vertical-Scroll Table in Light Theme (Zero Horizontal Scroll) */}
                <div
                  className="overflow-y-auto overflow-x-hidden max-h-[720px] select-text bg-white"
                  style={{ scrollbarWidth: 'thin', scrollbarColor: '#94a3b8 #f1f5f9' }}
                >
                  {loading && availableProducts.length === 0 ? (
                    <div className="py-20 flex flex-col items-center justify-center gap-3 text-xs text-slate-500">
                      <Spinner size="md" />
                      <span className="font-bold">Loading products from Admin PDFs...</span>
                    </div>
                  ) : isPdfNotFound ? (
                    <div className="py-16 px-6 text-center space-y-4">
                      <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                        <AlertCircle className="w-7 h-7" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-lg font-black text-rose-900">PDF Not Found</h4>
                        <p className="text-xs text-slate-600 max-w-md mx-auto">
                          No PDF has been added on the Admin side for{' '}
                          <span className="font-bold text-navy">{activeSelectionLabel}</span> yet.
                        </p>
                      </div>
                      {availableCatalogs.length > 0 && (
                        <button
                          type="button"
                          onClick={handleResetFiltersInternal}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-blue-700 text-white text-xs font-black shadow-sm cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>View Available Admin PDFs</span>
                        </button>
                      )}
                    </div>
                  ) : (
                  <>
                  {/* Mobile & Narrow Screen Card View (< md) - Zero Horizontal Scroll */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {paginatedSheetProducts.length === 0 ? (
                      <div className="py-12 px-4 text-center text-xs text-slate-400">
                        {sheetSearch
                          ? `No products match "${sheetSearch}" in admin-uploaded PDFs.`
                          : 'No products found for this filter.'}
                      </div>
                    ) : (
                      paginatedSheetProducts.map((p, idx) => {
                        const rowNum = (safeSheetPage - 1) * SHEET_PAGE_SIZE + idx + 1;
                        const isSelected = selectedProduct?._rowUid
                          ? selectedProduct._rowUid === p._rowUid
                          : selectedProduct?.partNumber === p.partNumber &&
                            String(selectedProduct?.catalogId || '') === String(p.catalogId || '');
                        return (
                          <div
                            key={`sheet-card-${p.catalogId || 'cat'}-${p.partNumber}-${rowNum}`}
                            onClick={() => handleSelectProduct(p)}
                            className={`p-3.5 space-y-2 cursor-pointer transition-all ${
                              isSelected
                                ? 'bg-blue-50/90 border-l-4 border-primary'
                                : 'hover:bg-slate-50/80'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[10px] font-mono text-slate-400">#{rowNum}</span>
                                  <span className={`font-mono font-black text-xs break-all ${isSelected ? 'text-primary' : 'text-slate-900'}`}>
                                    <HighlightText text={p.partNumber} highlight={sheetSearch} />
                                  </span>
                                  {isSelected && (
                                    <span className="bg-amber-400 text-slate-950 text-[9px] font-black px-1.5 py-0.5 rounded-md">
                                      Active
                                    </span>
                                  )}
                                  <span className="bg-amber-100 border border-amber-300 text-amber-900 font-extrabold text-[10px] px-2 py-0.5 rounded-full">
                                    {p.discountPercentage}% OFF
                                  </span>
                                </div>
                                <p className="font-bold text-slate-900 text-xs mt-1">
                                  <HighlightText text={p.name} highlight={sheetSearch} />
                                </p>
                                <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                                  <HighlightText text={p.specifications || p.description || 'Precision B2B Industrial Standard'} highlight={sheetSearch} />
                                </p>
                                <p className="text-[10px] text-slate-500 mt-0.5">
                                  <HighlightText text={`${p.brand} • ${p.dimensions || p.section || p.categoryName}`} highlight={sheetSearch} />
                                </p>
                              </div>

                              <div className="text-right shrink-0">
                                {p.mrp > 0 ? (
                                  <>
                                    <span className="font-mono font-black text-emerald-700 text-sm block">
                                      {formatCurrency(p.wholesalePrice)}
                                    </span>
                                    <span className="font-mono text-[11px] text-slate-400 line-through block">
                                      {formatCurrency(p.mrp)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-mono font-black text-amber-700 text-xs bg-amber-50 border border-amber-200 px-2 py-0.5 rounded block">
                                    POR
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                              {isSelected ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-800 bg-emerald-50 border border-emerald-300 px-2.5 py-1 rounded-xl">
                                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Selected</span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleSelectProduct(p)}
                                  className="px-3 py-1 rounded-xl bg-slate-100 hover:bg-amber-400 hover:text-slate-950 text-slate-800 text-xs font-bold border border-slate-300 cursor-pointer"
                                >
                                  Select
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleAddToCart(p, 1)}
                                className="px-3 py-1 rounded-xl bg-primary hover:bg-blue-700 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Add</span>
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Desktop Table View (md+) - Fits 100% width with Zero Horizontal Scroll */}
                  <table className="hidden md:table w-full table-fixed text-left border-collapse text-xs">
                    {/* Sticky Table Header */}
                    <thead className="sticky top-0 bg-slate-100 text-slate-700 uppercase text-[10px] font-black tracking-wider border-b border-slate-200 z-10 shadow-sm">
                      <tr>
                        <th className="py-3 px-2 w-[6%] text-center">#</th>
                        <th className="py-3 px-2.5 w-[20%]">Part Number</th>
                        <th className="py-3 px-2.5 w-[30%]">Product &amp; Specs</th>
                        <th className="py-3 px-2 w-[10%] text-right">MRP</th>
                        <th className="py-3 px-1.5 w-[9%] text-center">Disc.</th>
                        <th className="py-3 px-2 w-[11%] text-right">Rate</th>
                        <th className="py-3 px-2 w-[14%] text-center">Action</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 font-sans bg-white">
                      {paginatedSheetProducts.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="py-16 text-center text-slate-400">
                            {sheetSearch
                              ? `No products match "${sheetSearch}" in admin-uploaded PDFs.`
                              : 'No products found for this filter.'}
                          </td>
                        </tr>
                      ) : (
                        paginatedSheetProducts.map((p, idx) => {
                          const rowNum = (safeSheetPage - 1) * SHEET_PAGE_SIZE + idx + 1;
                          const isSelected = selectedProduct?._rowUid
                            ? selectedProduct._rowUid === p._rowUid
                            : selectedProduct?.partNumber === p.partNumber &&
                              String(selectedProduct?.catalogId || '') === String(p.catalogId || '') &&
                              String(selectedProduct?.dimensions || '') === String(p.dimensions || '');
                          return (
                            <tr
                              key={`sheet-row-${p.catalogId || 'cat'}-${p.partNumber}-${rowNum}`}
                              onClick={() => handleSelectProduct(p)}
                              className={`group cursor-pointer transition-all duration-150 ${
                                isSelected
                                  ? 'bg-blue-50/90 text-navy font-semibold ring-2 ring-inset ring-primary/40 shadow-sm border-l-4 border-primary'
                                  : 'hover:bg-slate-50/80 text-slate-800'
                              }`}
                            >
                              {/* S.No */}
                              <td className="py-3 px-2 text-center font-mono text-[11px] text-slate-400 align-top">
                                {rowNum}
                              </td>

                              {/* Part Number with Brand & Section */}
                              <td className="py-3 px-2.5 align-top break-words">
                                <div className="flex flex-wrap items-center gap-1">
                                  <span className={`font-mono font-black text-xs break-all ${isSelected ? 'text-primary' : 'text-slate-900 group-hover:text-primary transition-colors'}`}>
                                    <HighlightText text={p.partNumber} highlight={sheetSearch} />
                                  </span>
                                  {isSelected && (
                                    <span className="bg-amber-400 text-slate-950 text-[9px] font-black px-1.5 py-0.5 rounded-md">
                                      Active
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] text-slate-500 block mt-0.5 leading-tight break-words">
                                  <HighlightText text={`${p.brand} • ${p.section || p.categoryName}`} highlight={sheetSearch} />
                                </span>
                              </td>

                              {/* Description, Specifications & Dimensions/Series */}
                              <td className="py-3 px-2.5 align-top break-words">
                                <p className="font-bold text-slate-900 text-xs leading-snug">
                                  <HighlightText text={p.name} highlight={sheetSearch} />
                                </p>
                                <p className="text-[11px] text-slate-500 font-mono mt-0.5 line-clamp-2">
                                  <HighlightText text={p.specifications || p.description || 'Precision B2B Industrial Standard'} highlight={sheetSearch} />
                                </p>
                                {(p.dimensions || p.section) && (
                                  <span className="inline-block mt-1 text-[10px] font-mono text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 break-words">
                                    <HighlightText text={p.dimensions || p.section} highlight={sheetSearch} />
                                  </span>
                                )}
                              </td>

                              {/* Admin PDF List MRP */}
                              <td className="py-3 px-2 text-right font-mono text-[11px] text-slate-400 align-top whitespace-nowrap">
                                {p.mrp > 0 ? (
                                  <span className="line-through">{formatCurrency(p.mrp)}</span>
                                ) : (
                                  <span className="text-amber-700 font-bold">POR</span>
                                )}
                              </td>

                              {/* Authorized Discount */}
                              <td className="py-3 px-1.5 text-center align-top">
                                <span className="bg-amber-100 border border-amber-300 text-amber-900 font-extrabold text-[10px] px-1.5 py-0.5 rounded-full inline-block whitespace-nowrap">
                                  {p.discountPercentage}%
                                </span>
                              </td>

                              {/* Net Wholesale Rate */}
                              <td className="py-3 px-2 text-right font-mono font-black text-emerald-700 text-xs sm:text-[13px] align-top whitespace-nowrap">
                                {p.mrp > 0 ? (
                                  formatCurrency(p.wholesalePrice)
                                ) : (
                                  <span className="text-amber-700 text-[11px]">On Request</span>
                                )}
                              </td>

                              {/* Action Buttons */}
                              <td className="py-3 px-2 text-center align-top" onClick={(e) => e.stopPropagation()}>
                                <div className="flex flex-col items-stretch gap-1.5">
                                  {isSelected ? (
                                    <span className="inline-flex items-center justify-center gap-1 text-[10px] font-black text-emerald-800 bg-emerald-50 border border-emerald-300 px-2 py-1 rounded-lg whitespace-nowrap">
                                      <CheckCircle className="w-3 h-3 text-emerald-600 shrink-0" />
                                      <span>Selected</span>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleSelectProduct(p)}
                                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-amber-400 hover:text-slate-950 text-slate-800 text-[11px] font-bold transition-all border border-slate-300 cursor-pointer whitespace-nowrap"
                                    >
                                      Select
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => handleAddToCart(p, 1)}
                                    className="px-2 py-1 rounded-lg bg-primary hover:bg-blue-700 text-white text-[11px] font-black transition-all shadow-sm flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                                    title="Add 1 to Cart"
                                  >
                                    <Plus className="w-3 h-3 shrink-0" />
                                    <span>Add</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                  </>
                  )}
                </div>

                {/* Pagination Bar + Footer Summary Bar */}
                {totalSheetPages > 1 && !isPdfNotFound && (
                  <div className="px-4 py-2.5 bg-slate-100/80 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-slate-600 font-semibold">
                      Page {safeSheetPage} of {totalSheetPages} • Showing {(safeSheetPage - 1) * SHEET_PAGE_SIZE + 1}–{Math.min(safeSheetPage * SHEET_PAGE_SIZE, sheetFilteredProducts.length)} of {sheetFilteredProducts.length}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safeSheetPage <= 1}
                        onClick={() => setSheetPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold disabled:opacity-40 cursor-pointer hover:bg-slate-50"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Prev</span>
                      </button>
                      <button
                        type="button"
                        disabled={safeSheetPage >= totalSheetPages}
                        onClick={() => setSheetPage((p) => Math.min(totalSheetPages, p + 1))}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold disabled:opacity-40 cursor-pointer hover:bg-slate-50"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Table Footer Summary Bar in Light Theme */}
                <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Official Manufacturer B2B Wholesale Schedule • All Prices Subject to 18% GST</span>
                  </div>
                  <div className="font-mono text-primary font-bold">
                    Total {sheetFilteredProducts.length} Item{sheetFilteredProducts.length !== 1 ? 's' : ''}
                  </div>
                </div>
              </div>
            )}

            {/* VIEW 2: ORIGINAL PDF DOCUMENT (CANVAS VIEWER - VIEW ONLY, NO DOWNLOAD) */}
            {rightViewMode === 'canvas' && (
              !isPdfNotFound && (activePdfInfo.url || activePdfInfo.catalogId) ? (
                <InteractivePdfDocumentViewer
                  pdfUrl={activePdfInfo.rawFileUrl || activePdfInfo.url}
                  catalogId={activePdfInfo.catalogId || selectedCatalogId || catalogData?._id || ''}
                  title={activePdfInfo.title}
                  fileName={activePdfInfo.fileName}
                  searchTerm={sheetSearch}
                  onSearchChange={(term) => {
                    setSheetSearch(term);
                    if (onSearchChange) onSearchChange(term);
                  }}
                  brandName={activeBrand === 'ALL' ? '' : activeBrand}
                  availableProducts={availableProducts}
                  selectedProduct={selectedProduct}
                  onSelectProduct={handleSelectProduct}
                  discountPercentage={activePdfInfo.discountPercentage ?? currentBrandRule?.discountPct ?? 48}
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-3 bg-slate-50">
                  <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <p className="text-base font-black text-rose-900">PDF Not Found</p>
                  <p className="text-xs text-slate-600 max-w-sm">
                    {isPdfNotFound
                      ? `No PDF has been added on the Admin side for "${activeSelectionLabel}".`
                      : 'This catalog PDF file is not available for preview.'}
                  </p>
                </div>
              )
            )}
          </div>
        </div>

        {/* ========================================================
            RIGHT COLUMN (5 Cols on lg):
            ACTIVE SELECTED PRODUCT CARD + ADD TO CART + QUOTATION
            ======================================================== */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
          <div className="bg-white rounded-3xl border border-blue-200/90 shadow-xl overflow-hidden transition-all">
            {/* Card Top Banner with Brand & Authenticity Tag */}
            <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 p-4 text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="bg-amber-400 text-slate-950 font-black text-xs px-2.5 py-0.5 rounded-lg uppercase tracking-wider shadow-xs shrink-0">
                  {selectedProduct?.brand || (activeBrand !== 'ALL' ? activeBrand : 'Industrial')}
                </span>
                <span className="text-xs font-bold text-blue-100 truncate">
                  {selectedProduct?.categoryName || 'Industrial Spares'}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-300 bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-400/30 shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>100% Genuine</span>
              </span>
            </div>

            {selectedProduct ? (
              <div className="p-5 space-y-4">
                <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">
                  {/* Product Image */}
                  <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-slate-50 border border-slate-200 p-2 flex items-center justify-center shrink-0 overflow-hidden shadow-xs relative group">
                    <img
                      src={getProductImageUrl(selectedProduct)}
                      alt={selectedProduct?.name || 'Industrial Product'}
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = currentBrandRule?.image || FALLBACK_IMAGE;
                      }}
                    />
                    {discountPct > 0 && (
                      <span className="absolute bottom-1 right-1 bg-slate-900/80 text-amber-300 text-[9px] font-black px-1.5 py-0.5 rounded">
                        {discountPct}% OFF
                      </span>
                    )}
                  </div>

                  {/* Product Name, Part Number & Section */}
                  <div className="flex-1 space-y-1.5 text-center sm:text-left min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded-md inline-block break-all">
                      Part #{selectedProduct.partNumber}
                    </span>
                    <h3 className="text-base sm:text-lg font-black text-navy leading-snug break-words">
                      {selectedProduct.name}
                    </h3>
                    <p className="text-xs text-secondaryText leading-relaxed">
                      {selectedProduct.section || selectedProduct.categoryName || 'Industrial Power Transmission Component'}
                    </p>
                    {(selectedProduct.specifications || selectedProduct.dimensions) && (
                      <p className="text-[11px] font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 break-words">
                        {selectedProduct.specifications || selectedProduct.dimensions}
                      </p>
                    )}
                    <div className="pt-1 flex flex-wrap items-center gap-1.5 justify-center sm:justify-start">
                      <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        ✓ In Stock - Dispatches in 24h
                      </span>
                      <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                        🚚 Standard Insured Shipping
                      </span>
                    </div>
                  </div>
                </div>

                {/* Real-Time B2B Wholesale Pricing Breakdown */}
                <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500 font-medium">Official Admin List MRP (from PDF):</span>
                    <span className="font-bold text-slate-800 line-through">
                      {mrp > 0 ? formatCurrency(mrp) : 'POR'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-xs">
                    <span className="font-extrabold text-amber-700 flex items-center gap-1">
                      <BadgePercent className="w-3.5 h-3.5" />
                      Authorized Wholesale Discount ({discountPct}% OFF):
                    </span>
                    <span className="font-black text-amber-700">
                      - {formatCurrency(discountAmount)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-200">
                    <span className="text-slate-600 font-bold">Unit Net Wholesale Rate:</span>
                    <span className="font-black text-slate-900 font-mono">
                      {netWholesalePrice > 0 ? `${formatCurrency(netWholesalePrice)} / Unit` : 'On Request'}
                    </span>
                  </div>

                  {/* Real-Time Multiplied Order Total on Quantity Change */}
                  <div className="pt-2 border-t-2 border-dashed border-blue-200 flex justify-between items-baseline bg-blue-50/60 p-2.5 rounded-xl">
                    <div>
                      <span className="text-xs font-black uppercase tracking-wide text-blue-950 block">
                        Total for {selectedProductQty} {selectedProductQty > 1 ? 'Units' : 'Unit'}:
                      </span>
                      <span className="text-[10px] text-slate-500">
                        Subtotal: {formatCurrency(lineSubtotal)} + 18% GST ({formatCurrency(lineTax)})
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-xl sm:text-2xl font-black text-blue-900 font-mono">
                        {formatCurrency(lineGrandTotal)}
                      </span>
                      <span className="text-[10px] text-emerald-700 block font-bold">
                        (All Taxes &amp; Freight Included)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Quantity Selector & Action Buttons */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between gap-3 bg-slate-100/80 p-2 rounded-2xl border border-slate-200">
                    <span className="text-xs font-bold text-slate-700 pl-2">Order Quantity:</span>
                    <div className="flex items-center gap-1 bg-white rounded-xl border border-slate-300 p-1 shadow-2xs">
                      <button
                        type="button"
                        onClick={() => setSelectedProductQty((q) => Math.max(1, q - 1))}
                        className="p-1 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-navy cursor-pointer transition-colors"
                        title="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min="1"
                        value={selectedProductQty}
                        onChange={(e) => setSelectedProductQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        className="w-12 text-center text-xs font-black text-navy bg-transparent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setSelectedProductQty((q) => q + 1)}
                        className="p-1 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-navy cursor-pointer transition-colors"
                        title="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleAddToCart(selectedProduct, selectedProductQty)}
                      className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-blue-700 text-white font-black text-xs transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ShoppingBag className="w-4 h-4 text-amber-300" />
                      <span>Add to Quotation Cart</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProductForQuote(selectedProduct);
                        setOrderQuantity(selectedProductQty);
                        setIsOrderModalOpen(true);
                      }}
                      className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-slate-950" />
                      <span>Generate Quotation</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center space-y-2 text-xs text-slate-500">
                <Package className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="font-bold text-slate-700">No Product Selected</p>
                <p>Click any product row in the table on the left to view its details, pricing, and order options here.</p>
              </div>
            )}
          </div>

          {/* STICKY QUOTATION CART SUMMARY (When items added) */}
          {cartItems.length > 0 && (
            <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 rounded-3xl p-4 sm:p-5 border border-amber-400/40 text-white shadow-2xl space-y-3 animate-fadeIn">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-xs">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">
                      Quotation Cart ({totalItemCount} {totalItemCount > 1 ? 'Units' : 'Unit'} • {cartItems.length} {cartItems.length > 1 ? 'Items' : 'Item'})
                    </h4>
                    <span className="text-xs text-amber-300 font-bold font-mono">
                      Total: {formatCurrency(cartGrandTotal)} (incl. 18% GST)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={openCart}
                    className="text-xs text-amber-300 hover:text-white font-bold bg-white/10 hover:bg-white/20 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                  >
                    View Cart
                  </button>
                  <button
                    type="button"
                    onClick={clearCart}
                    className="text-xs text-rose-400 hover:underline font-bold cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin">
                {cartItems.map((item) => (
                  <div
                    key={item.partNumber}
                    className="flex items-center justify-between p-2 rounded-xl bg-white/5 border border-white/10 text-xs"
                  >
                    <div className="truncate mr-2 flex-1">
                      <span className="font-extrabold text-amber-300">{item.partNumber}</span>
                      <span className="text-slate-400 text-[11px] block truncate">{item.name}</span>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="flex items-center gap-0.5 bg-white/10 rounded-lg p-0.5 border border-white/20">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.partNumber, item.quantity - 1)}
                          className="p-1 hover:bg-white/20 rounded text-slate-300 hover:text-white cursor-pointer"
                          title="Decrease"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center font-mono font-bold text-white text-[11px]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.partNumber, item.quantity + 1)}
                          className="p-1 hover:bg-white/20 rounded text-slate-300 hover:text-white cursor-pointer"
                          title="Increase"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <span className="font-mono font-bold text-white min-w-[65px] text-right">
                        {formatCurrency(item.amount)}
                      </span>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.partNumber)}
                        className="text-slate-400 hover:text-rose-400 cursor-pointer"
                        title="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProductForQuote(null);
                    setIsOrderModalOpen(true);
                  }}
                  className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-all flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Generate Quotation</span>
                </button>

                <button
                  type="button"
                  onClick={openCart}
                  className="w-full py-2.5 rounded-xl bg-primary hover:bg-blue-700 text-white font-black text-xs transition-all flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Open Cart Drawer</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================
          MODAL: Generate Official Quotation (Portaled to document.body above Footer)
          ======================================================== */}
      {isOrderModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
        <div className="fixed inset-0 z-[1000] flex items-start justify-center pt-6 sm:pt-10 pb-6 px-4 bg-slate-950/75 backdrop-blur-xs overflow-y-auto animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-5 border border-slate-200 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-black text-navy">Generate Official B2B Quotation</h3>
                <p className="text-xs text-secondaryText">
                  Instant GST invoice quotation with factory discounts &amp; delivery terms
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOrderModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-navy cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleGenerateQuotationSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Your Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={orderForm.name}
                    onChange={(e) => setOrderForm({ ...orderForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="e.g. Senthil Kumar"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Phone / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={orderForm.phone}
                    onChange={(e) => setOrderForm({ ...orderForm, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="+91 98765 43210"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Company / Firm Name
                  </label>
                  <input
                    type="text"
                    value={orderForm.companyName}
                    onChange={(e) => setOrderForm({ ...orderForm, companyName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="e.g. Sri Balaji Mills Ltd"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Delivery City / Destination
                  </label>
                  <input
                    type="text"
                    value={orderForm.deliveryLocation}
                    onChange={(e) => setOrderForm({ ...orderForm, deliveryLocation: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="e.g. Coimbatore / Chennai"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Email Address (For Approved PDF) *
                </label>
                <input
                  type="email"
                  required
                  value={orderForm.email}
                  onChange={(e) => setOrderForm({ ...orderForm, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder="e.g. procurement@company.com"
                />
              </div>

              {/* Items Summary preview */}
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 block">
                  Quotation Line Item Details:
                </span>
                {selectedProductForQuote ? (
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>
                      {selectedProductForQuote.partNumber} x {orderQuantity} Units
                    </span>
                    <span className="font-mono text-primary">
                      {formatCurrency((selectedProductForQuote.wholesalePrice || 1000) * orderQuantity)}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>Quotation Cart ({cartItems.length} Products)</span>
                    <span className="font-mono text-primary">{formatCurrency(cartSubtotal)}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200 flex justify-between items-center text-xs font-extrabold text-navy">
                  <span>Grand Total (incl. 18% GST):</span>
                  <span className="font-mono text-base text-primary">
                    {selectedProductForQuote
                      ? (() => {
                          const modalSub = (selectedProductForQuote.wholesalePrice || 1000) * orderQuantity;
                          const modalGst = roundGstAmount(modalSub * 0.18);
                          return formatCurrency(roundGstAmount(modalSub + modalGst));
                        })()
                      : formatCurrency(cartGrandTotal)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={orderSubmitting}
                className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {orderSubmitting ? (
                  <>
                    <Spinner size="xs" />
                    <span>Generating Official GST Invoice...</span>
                  </>
                ) : (
                  <>
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Confirm &amp; Generate Official Quotation</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
};
