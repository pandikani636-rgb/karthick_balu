import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import api, { getAssetUrl } from '../../services/api';
import { formatCurrency } from '../../utils/formatters';
import { Spinner } from './Spinner';
import { matchesCompactSearch } from '../../utils/officialBrandsData';

export const PdfCatalogDataView = ({
  initialSearch = '',
  initialCategory = 'ALL',
  initialBrand = 'ALL',
  initialSection = 'ALL',
  onSearchChange,
}) => {
  const [catalog, setCatalog] = useState({ categories: [] });
  const [search, setSearch] = useState(initialSearch);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (initialBrand && initialBrand !== 'ALL') params.brand = initialBrand;
      if (initialCategory && initialCategory !== 'ALL') params.category = initialCategory;

      const response = await api.get('/pdf-catalog', { params });
      const data = response?.data ?? response;
      setCatalog(data?.categories ? data : { categories: [] });
    } catch (fetchError) {
      setError(fetchError.message || 'Unable to load the uploaded PDF catalog.');
    } finally {
      setLoading(false);
    }
  }, [initialBrand, initialCategory]);

  useEffect(() => {
    fetchCatalog();
    window.addEventListener('focus', fetchCatalog);
    const refreshId = window.setInterval(fetchCatalog, 60000);
    return () => {
      window.removeEventListener('focus', fetchCatalog);
      window.clearInterval(refreshId);
    };
  }, [fetchCatalog]);

  const sections = useMemo(() => {
    const query = search.trim().toLowerCase();
    const result = [];

    for (const category of catalog.categories || []) {
      for (const subcategory of category.subcategories || []) {
        const sectionName = subcategory.name || category.name;
        if (
          initialSection &&
          initialSection !== 'ALL' &&
          initialSection !== 'All Sections' &&
          !sectionName.toLowerCase().includes(initialSection.toLowerCase())
        ) {
          continue;
        }
        const products = (subcategory.products || []).filter((product) => {
          if (!query) return true;
          return matchesCompactSearch([product.partNumber, product.name, product.brand, product.specifications, product.dimensions], query);
        });
        if (products.length === 0) continue;

        result.push({
          key: `${category._id || category.name}-${subcategory._id || subcategory.name}`,
          name: sectionName,
          image:
            subcategory.image ||
            category.image ||
            products.find((product) => product.image)?.image ||
            '',
          products,
        });
      }
    }

    return result;
  }, [catalog, search, initialSection]);

  const handleSearchChange = (event) => {
    const value = event.target.value;
    setSearch(value);
    onSearchChange?.(value);
  };

  if (loading && sections.length === 0) {
    return (
      <div className="flex min-h-40 items-center justify-center rounded-2xl border border-slate-200 bg-white">
        <Spinner />
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        {error}
      </div>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center border-b border-slate-200 px-4 py-3">
        <Search className="mr-2 h-4 w-4 shrink-0 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={handleSearchChange}
          placeholder="Search products by name"
          aria-label="Search products by name"
          className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
        />
      </div>

      <div className="max-h-[70vh] overflow-y-auto p-4">
        {sections.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            {search ? 'No matching products found.' : 'No products are available from admin-uploaded PDFs yet.'}
          </p>
        ) : (
          <div className="space-y-5">
            {sections.map((section) => (
              <section key={section.key} className="overflow-hidden rounded-xl border border-slate-200">
                <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
                  {section.image && (
                    <img
                      src={getAssetUrl(section.image)}
                      alt={section.name}
                      className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-1"
                      loading="lazy"
                    />
                  )}
                  <h3 className="font-bold text-slate-900">{section.name}</h3>
                </div>

                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-white text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Product Name</th>
                      <th className="w-40 px-4 py-2.5 text-right font-semibold">Product Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {section.products.map((product, index) => {
                      const price = Number(product.mrp) || Number(product.wholesalePrice) || 0;
                      return (
                        <tr key={product._id || `${section.key}-${index}`} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-medium text-slate-800">{product.name}</td>
                          <td className="px-4 py-3 text-right font-bold text-slate-900">
                            {formatCurrency(price)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
