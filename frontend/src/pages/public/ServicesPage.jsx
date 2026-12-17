import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import {
  Search,
  RotateCcw,
  Tag,
  Layers,
  FolderOpen,
  FileText,
} from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { Button } from '../../components/common/Button';
import { BackButton } from '../../components/common/BackButton';
import { PdfCatalogViewer } from '../../components/common/PdfCatalogViewer';
import {
  FOURTEEN_OFFICIAL_MAKES,
  INDUSTRIAL_CATEGORIES,
  compactSearchStr,
} from '../../utils/officialBrandsData';
import { getGearBusinessRoute } from '../../data/gearBusinesses';

export const ServicesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { categories } = useSite();

  const resolveBrandFromQuery = (q) => {
    const clean = compactSearchStr(q);
    if (!clean) return null;
    return (
      FOURTEEN_OFFICIAL_MAKES.find((m) => {
        if (m.code === 'ALL') return false;
        const codeC = compactSearchStr(m.code);
        const nameC = compactSearchStr(m.name);
        return (
          codeC === clean ||
          nameC === clean ||
          (clean.length >= 3 && (codeC.includes(clean) || nameC.includes(clean)))
        );
      }) || null
    );
  };

  // Search and selection states
  const initialBrandParam = searchParams.get('brand');
  const initialSearchParam = searchParams.get('search') || '';
  const matchedFromSearch = !initialBrandParam ? resolveBrandFromQuery(initialSearchParam) : null;

  const [search, setSearch] = useState(matchedFromSearch ? '' : initialSearchParam);
  const [selectedBrand, setSelectedBrand] = useState(
    initialBrandParam || matchedFromSearch?.code || 'ALL'
  );
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'ALL');
  const [selectedSection, setSelectedSection] = useState('ALL');
  const [selectedCatalogId, setSelectedCatalogId] = useState(searchParams.get('catalogId') || '');
  const [activeCatalogs, setActiveCatalogs] = useState([]);
  const [activeCatalogSections, setActiveCatalogSections] = useState([]);

  // Sync state if URL query params change
  useEffect(() => {
    const brandParam = searchParams.get('brand');
    const searchParam = searchParams.get('search');
    const categoryParam = searchParams.get('category');
    const catalogParam = searchParams.get('catalogId');

    if (catalogParam) {
      setSelectedCatalogId(catalogParam);
      setSelectedBrand('ALL');
      setSelectedCategory('ALL');
      setSearch('');
    } else if (brandParam) {
      const gearBusinessRoute = getGearBusinessRoute(brandParam);
      if (gearBusinessRoute) {
        navigate(gearBusinessRoute, { replace: true });
        return;
      }
      setSelectedCatalogId('');
      setSelectedBrand(brandParam);
      setSelectedCategory('ALL');
      setSearch('');
    } else if (categoryParam) {
      setSelectedCatalogId('');
      setSelectedBrand('ALL');
      setSelectedCategory(categoryParam);
      setSearch('');
    } else if (searchParam) {
      const gearBusinessRoute = getGearBusinessRoute(searchParam);
      if (gearBusinessRoute) {
        navigate(gearBusinessRoute, { replace: true });
        return;
      }
      const matched = resolveBrandFromQuery(searchParam);
      if (matched) {
        const gearBusinessRoute = getGearBusinessRoute(matched.code);
        if (gearBusinessRoute) {
          navigate(gearBusinessRoute, { replace: true });
          return;
        }
        setSelectedCatalogId('');
        setSelectedBrand(matched.code);
        setSelectedCategory('ALL');
        setSearch('');
      } else {
        setSearch(searchParam);
      }
    }
  }, [searchParams, navigate]);

  // All 14 Official Makes + any custom brands uploaded in Admin Panel (all clickable!)
  const allMakesList = useMemo(() => {
    const byCode = new Map();

    FOURTEEN_OFFICIAL_MAKES.filter((m) => m.code !== 'ALL').forEach((m) => {
      const matchedCat = (activeCatalogs || []).find((c) => {
        const b = String(c.brand || '').trim().toLowerCase();
        return b === m.code.toLowerCase() || b === m.name.toLowerCase();
      });
      byCode.set(m.code.toLowerCase(), {
        code: m.code,
        name: m.name,
        discountPct: matchedCat?.discountPercentage ?? m.discountPct,
        hasPdf: Boolean(matchedCat),
      });
    });

    // Include any custom brands uploaded in Admin that aren't among the 14 makes
    (activeCatalogs || []).forEach((cat) => {
      const rawBrand = String(cat.brand || '').trim();
      if (!rawBrand || rawBrand.toLowerCase() === 'general') return;
      const key = rawBrand.toLowerCase();
      if (!byCode.has(key)) {
        byCode.set(key, {
          code: rawBrand,
          name: rawBrand,
          discountPct: cat.discountPercentage ?? 48,
          hasPdf: true,
        });
      }
    });

    const list = Array.from(byCode.values());
    return [
      { code: 'ALL', name: `All Brands (${list.filter((l) => l.hasPdf).length}/${list.length})`, discountPct: 48, hasPdf: true },
      ...list,
    ];
  }, [activeCatalogs]);

  // All Product Categories (INDUSTRIAL_CATEGORIES + any Admin-created ServiceCategories)
  // Always clickable so un-uploaded categories cleanly display "PDF Not Found"
  const allProductCategories = useMemo(() => {
    const merged = [...INDUSTRIAL_CATEGORIES];
    const existingNames = new Set(merged.map((c) => c.name.toLowerCase().trim()));

    (categories || []).forEach((dbCat) => {
      const nameLower = String(dbCat.name || '').toLowerCase().trim();
      if (!nameLower) return;
      const alreadyCovered =
        existingNames.has(nameLower) ||
        merged.some((m) => m.id !== 'ALL' && (m.name.toLowerCase().includes(nameLower) || nameLower.includes(m.name.toLowerCase())));
      if (!alreadyCovered) {
        merged.push({
          id: dbCat._id,
          name: dbCat.name,
          label: dbCat.name,
          brands: [],
          isDbCategory: true,
        });
      }
    });

    return merged;
  }, [categories]);

  // Dynamic sections strictly from the currently active Admin PDF(s)
  const currentSections = activeCatalogSections;

  // When user searches for a specific brand/category in search bar (space-insensitive)
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = (search || '').trim().toLowerCase();
    const qCompact = compactSearchStr(q);
    if (!qCompact) return;

    const gearBusinessRoute = getGearBusinessRoute(q);
    if (gearBusinessRoute) {
      navigate(gearBusinessRoute);
      return;
    }

    const matchedMake = allMakesList.find((m) => {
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
      const gearBusinessRoute = getGearBusinessRoute(matchedMake.code);
      if (gearBusinessRoute) {
        navigate(gearBusinessRoute);
        return;
      }
      setSelectedCatalogId('');
      setSelectedBrand(matchedMake.code);
      setSelectedSection('ALL');
      setSelectedCategory('ALL');
      setSearch('');
      return;
    }

    const matchedCat = allProductCategories.find((c) => {
      if (c.id === 'ALL') return false;
      const idC = compactSearchStr(c.id);
      const nameC = compactSearchStr(c.name);
      return idC === qCompact || nameC === qCompact || (qCompact.length >= 4 && nameC.includes(qCompact));
    });
    if (matchedCat) {
      setSelectedCatalogId('');
      setSelectedBrand('ALL');
      setSelectedCategory(matchedCat.id);
      setSelectedSection('ALL');
      setSearch('');
    }
  };

  const handleBrandSelect = (brandCode) => {
    const gearBusinessRoute = getGearBusinessRoute(brandCode);
    if (gearBusinessRoute) {
      navigate(gearBusinessRoute);
      return;
    }
    setSelectedCatalogId('');
    setSelectedBrand(brandCode);
    setSelectedSection('ALL');
    setSelectedCategory('ALL');
    if (brandCode === 'ALL') {
      setSearchParams({});
    } else {
      setSearchParams({ brand: brandCode });
    }
  };

  const handleCategorySelect = (catId) => {
    setSelectedCatalogId('');
    setSelectedCategory(catId);
    setSelectedBrand('ALL');
    setSelectedSection('ALL');
    if (catId === 'ALL') {
      setSearchParams({});
    } else {
      setSearchParams({ category: catId });
    }
  };

  const handleCatalogChipSelect = (catalogId) => {
    setSelectedCatalogId(String(catalogId));
    setSelectedBrand('ALL');
    setSelectedCategory('ALL');
    setSelectedSection('ALL');
    setSearch('');
    setSearchParams({ catalogId: String(catalogId) });
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedCatalogId('');
    setSelectedBrand('ALL');
    setSelectedCategory('ALL');
    setSelectedSection('ALL');
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 space-y-6">
      {/* 1. TOP NAVIGATION: Back to Home */}
      <div className="flex items-center justify-between">
        <BackButton inline label="Back to Home" fallbackPath="/" />
      </div>

      {/* 2. HERO BANNER: Royal Blue Gradient with Search inside */}
      <div className="relative overflow-hidden bg-gradient-to-r from-blue-600 via-blue-600 to-blue-700 rounded-3xl p-6 sm:p-8 md:p-10 text-white shadow-xl border border-blue-400/40 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="relative z-10 space-y-3 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-black text-amber-300 uppercase tracking-widest bg-amber-400/20 px-3.5 py-1 rounded-full border border-amber-400/30">
              45% - 48% OFF MRP LIST
            </span>
            <span className="text-xs font-bold text-white bg-white/15 px-3.5 py-1 rounded-full border border-white/20">
              🚚 Free Delivery Included
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white leading-tight tracking-tight">
            Industrial Bearings, Belts &amp; Motors
          </h1>

          <p className="text-xs sm:text-sm text-blue-100 leading-relaxed max-w-xl">
            Browse all products extracted from Admin PDF catalogs. Click any brand, product category, or PDF catalog below to view its complete contents.
          </p>
        </div>

        {/* Right Side: Search Input */}
        <form
          onSubmit={handleSearchSubmit}
          className="w-full md:w-96 relative flex items-center bg-white rounded-full p-1.5 shadow-xl border border-white/80"
        >
          <Search className="w-4 h-4 text-slate-400 ml-3 mr-2 shrink-0" />
          <input
            type="text"
            placeholder="Search part # or brand (e.g. PIX, Diamond, 08B-1, C-98)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full py-2 bg-transparent text-slate-900 text-xs sm:text-sm font-bold focus:outline-none placeholder:text-slate-400 pr-20"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-24 text-slate-400 hover:text-slate-600 text-xs font-bold px-1 cursor-pointer"
            >
              Clear
            </button>
          )}
          <button
            type="submit"
            className="absolute right-1 px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-sm transition-colors cursor-pointer"
          >
            Search
          </button>
        </form>
      </div>

      {/* 3. UNIFIED BRAND, CATEGORY & ADMIN PDF CATALOG SELECTOR */}
      <div className="bg-[#1a2d5e] rounded-3xl p-5 sm:p-6 border border-blue-900/60 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm font-black text-amber-400 uppercase tracking-wider flex items-center gap-2">
              <Tag className="w-4 h-4 text-amber-400" />
              <span>AUTHORIZED INDUSTRIAL MAKES &amp; BRANDS:</span>
            </span>
          </div>

          {(selectedBrand !== 'ALL' || selectedCategory !== 'ALL' || selectedCatalogId || search) && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs text-amber-300 hover:text-white font-bold flex items-center gap-1.5 cursor-pointer transition-colors self-start sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        {/* All Makes (Clicking any make without an Admin PDF displays "PDF Not Found") */}
        <div className="flex flex-wrap items-center gap-2.5">
          {allMakesList.map((make) => {
            const isSelected = !selectedCatalogId && selectedBrand.toLowerCase() === make.code.toLowerCase();
            const isAll = make.code === 'ALL';

            if (isAll) {
              return (
                <button
                  key="ALL"
                  type="button"
                  onClick={() => handleBrandSelect('ALL')}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    isSelected && selectedCategory === 'ALL'
                      ? 'bg-amber-400 text-slate-950 shadow-md ring-2 ring-amber-300'
                      : 'bg-white/10 hover:bg-white/20 text-white border border-white/10'
                  }`}
                >
                  {make.name}
                </button>
              );
            }

            return (
              <button
                key={make.code}
                type="button"
                onClick={() => handleBrandSelect(make.code)}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
                  isSelected
                    ? 'bg-amber-400 text-slate-950 shadow-lg ring-2 ring-amber-300 scale-105'
                    : 'bg-white/10 hover:bg-white/20 text-white border border-white/10'
                }`}
              >
                <span>{make.name}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-black ${
                    isSelected
                      ? 'bg-slate-950 text-amber-400'
                      : 'bg-amber-400/20 text-amber-300'
                  }`}
                >
                  {make.discountPct}% OFF
                </span>
              </button>
            );
          })}
        </div>

        {/* All Product Categories (Clicking a category without an Admin PDF displays "PDF Not Found") */}
        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[11px] font-bold text-blue-200 uppercase tracking-wider flex items-center gap-1.5 mr-1">
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            <span>Product Categories:</span>
          </span>
          {allProductCategories.map((cat) => {
            const isCatActive = !selectedCatalogId && selectedCategory.toLowerCase() === String(cat.id).toLowerCase();
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategorySelect(cat.id)}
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

        {/* Dynamic Sections Bar - Rendered directly underneath */}
        {currentSections && currentSections.length > 0 && (
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2 text-xs animate-fadeIn">
            <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5 mr-1">
              <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>Sections in {selectedBrand !== 'ALL' ? selectedBrand : 'Catalog'}:</span>
            </span>
            {currentSections.map((sec) => {
              const isSecActive =
                (selectedSection || 'ALL').toLowerCase() === sec.toLowerCase() ||
                (sec.toLowerCase().includes('all') && (!selectedSection || selectedSection === 'ALL'));
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSelectedSection(sec)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    isSecActive
                      ? 'bg-amber-400 text-slate-950 font-black shadow-xs ring-1 ring-amber-300 scale-102'
                      : 'bg-white/5 hover:bg-white/15 text-slate-300 border border-white/10'
                  }`}
                >
                  {sec}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. MAIN INTERACTIVE PDF CATALOG VIEWER & PRODUCTS TABLE */}
      <PdfCatalogViewer
        hideTopSelector
        initialSearch={search}
        initialBrand={selectedBrand}
        initialCategory={selectedCategory}
        initialSection={selectedSection}
        initialCatalogId={selectedCatalogId}
        onBrandSelect={(b) => handleBrandSelect(b)}
        onCategorySelect={(c) => handleCategorySelect(c)}
        onCatalogSelect={(cid) => handleCatalogChipSelect(cid)}
        onSearchChange={(s) => setSearch(s)}
        onSectionChange={(sec) => setSelectedSection(sec)}
        onResetAll={handleResetFilters}
        onCatalogsLoaded={setActiveCatalogs}
        onSectionsLoaded={setActiveCatalogSections}
      />

      {/* 5. DIRECT BULK INQUIRIES & CUSTOM RFQ FOOTER BANNER */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 rounded-3xl p-6 sm:p-8 border border-blue-900/40 text-white flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl">
        <div className="space-y-1">
          <h3 className="text-lg sm:text-xl font-black text-white">
            Need a Specific Part Number or Custom Size?
          </h3>
          <p className="text-xs text-slate-300 max-w-2xl">
            We supply complete industrial ranges from PIX, Diamond, Fenner, SKF, Timken, NBC, Siemens, ABB, and Shanthi Gears with mill test certificates, OEM warranty, and factory pricing.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Link to="/rfq">
            <Button
              variant="accent"
              size="md"
              className="font-black text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 border border-amber-500 shadow-md"
            >
              Submit Custom RFQ
            </Button>
          </Link>
          <Link to="/contact">
            <Button
              variant="secondary"
              size="md"
              className="font-bold text-xs bg-white/10 text-white hover:bg-white/20 border border-white/20"
            >
              Contact Sales Desk
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};
