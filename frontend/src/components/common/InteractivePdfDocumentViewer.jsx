import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist/build/pdf';
import {
  Search,
  ChevronDown,
  ChevronUp,
  ZoomIn,
  ZoomOut,
  FileText,
  AlertCircle,
  X,
  ShieldCheck,
  MousePointerClick,
  RefreshCw,
  Copy,
  Check,
  Tag,
} from 'lucide-react';
import { Spinner } from './Spinner';
import { getAssetUrl, API_BASE_URL } from '../../services/api';
import { compactSearchStr, alphaNumSearchStr } from '../../utils/officialBrandsData';

// Configure PDF.js worker (uses local self-hosted worker for 100% reliable rendering)
if (typeof window !== 'undefined') {
  try {
    if (pdfjsLib.GlobalWorkerOptions) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = `${window.location.origin}/pdf.worker.min.js`;
    }
  } catch (e) {
    console.warn('[PDF.js Worker Setup]', e);
  }
}

/**
 * Calculates rectangle bounding box for an item at given viewport scale
 */
const getItemRect = (viewport, item, scale) => {
  try {
    if (!item?.transform || item.transform.length < 6) return null;
    const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
    const fontHeight = Math.hypot(tx[2], tx[3]) || Math.hypot(tx[0], tx[1]) || 9 * scale;
    const x = tx[4];
    const y = tx[5] - fontHeight * 0.92;
    const rawW = (item.width || 0) * viewport.scale;
    const fallbackW = Math.max((item.str || '').trim().length * fontHeight * 0.52, 8);
    const width = Math.max(rawW > 0 ? rawW : fallbackW, 8);
    const height = Math.max(fontHeight * 1.02, 8);
    return { x, y, width, height };
  } catch (err) {
    return null;
  }
};

const stripBrandPrefix = (val) =>
  String(val || '')
    .toLowerCase()
    .replace(
      /^(diamond|jk\s*fenner|fenner|nbc|fag|skf|timken|siemens|pix|abb|crompton|cg|bharat\s+bijlee|bb|shanthi\s+gears|shanthi|vignesh\s+gears|vignesh|ntn)\s+/i,
      ''
    )
    .trim();

const parsePriceToken = (raw) => {
  const cleaned = String(raw || '')
    .replace(/[₹$€£,\s]|rs\.?|inr/gi, '')
    .trim();
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(cleaned)) return 0;
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : 0;
};

const rectsOverlapMostly = (a, b, threshold = 0.65) => {
  const overlapX = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const overlapY = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  const inter = overlapX * overlapY;
  const areaA = Math.max(1, a.width * a.height);
  return inter / areaA >= threshold;
};

/**
 * InteractivePdfDocumentViewer
 * Renders full scrollable PDF document with in-document search, text highlighting,
 * and clickable products that immediately sync to the left side!
 */
export const InteractivePdfDocumentViewer = ({
  pdfUrl,
  catalogId = '',
  title = 'Official Manufacturer Price List',
  fileName = 'Catalog.pdf',
  searchTerm = '',
  onSearchChange,
  brandName = '',
  availableProducts = [],
  selectedProduct = null,
  onSelectProduct,
  discountPercentage = 48,
}) => {
  const containerRef = useRef(null);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [errorTitle, setErrorTitle] = useState('PDF Not Found');
  const [retryCount, setRetryCount] = useState(0);

  // Viewer options
  const [scale, setScale] = useState(1.15);
  const [inDocSearch, setInDocSearch] = useState(searchTerm || '');
  const [isSearching, setIsSearching] = useState(false);
  const [matches, setMatches] = useState([]);
  const [currentMatchIdx, setCurrentMatchIdx] = useState(0);
  const [activeElement, setActiveElement] = useState(null);
  const [copiedElementKey, setCopiedElementKey] = useState('');

  // Page text data cache: { [pageNumber]: { items: Array, text: string } }
  const pageTextDataRef = useRef({});

  // Sync incoming searchTerm from props
  useEffect(() => {
    if (searchTerm !== undefined && searchTerm !== inDocSearch) {
      setInDocSearch(searchTerm);
    }
  }, [searchTerm]);

  // Load PDF Document via direct Binary ArrayBuffer fetch to prevent worker origin/CORS fetch errors
  useEffect(() => {
    let isCancelled = false;
    setLoading(true);
    setError(null);
    setMatches([]);
    setCurrentMatchIdx(0);
    pageTextDataRef.current = {};

    const loadPdfData = async () => {
      const safePdfUrl = String(pdfUrl || '').trim();
      if (!safePdfUrl && !catalogId) {
        if (!isCancelled) {
          setErrorTitle('PDF Not Found');
          setError('No PDF file is linked to this catalog yet. Please upload the PDF file from Admin Panel.');
          setLoading(false);
        }
        return;
      }

      // Build candidate URLs to try in order (always prioritize reliable backend streaming endpoint)
      const candidates = [];
      const cacheBust = retryCount > 0 ? `?retry=${retryCount}&t=${Date.now()}` : '';

      if (catalogId) {
        candidates.push(`${API_BASE_URL}/pdf-catalog/${catalogId}/file${cacheBust}`);
        if (typeof window !== 'undefined') {
          candidates.push(`${window.location.origin}/api/v1/pdf-catalog/${catalogId}/file${cacheBust}`);
        }
      }

      if (safePdfUrl) {
        if (safePdfUrl.startsWith('http://') || safePdfUrl.startsWith('https://')) {
          candidates.push(safePdfUrl);
          if (safePdfUrl.includes('/uploads/')) {
            const uploadFile = safePdfUrl.split('/uploads/').pop();
            if (uploadFile && typeof window !== 'undefined') {
              candidates.push(`${window.location.origin}/uploads/${uploadFile}`);
              candidates.push(getAssetUrl(`/uploads/${uploadFile}`));
            }
          }
        } else if (safePdfUrl.startsWith('/uploads/') || safePdfUrl.includes('uploads/')) {
          if (typeof window !== 'undefined') {
            candidates.push(`${window.location.origin}${safePdfUrl.startsWith('/') ? safePdfUrl : `/${safePdfUrl}`}`);
          }
          candidates.push(getAssetUrl(safePdfUrl));
          candidates.push(safePdfUrl);
        } else {
          const cleanPath = safePdfUrl.startsWith('/') ? safePdfUrl : `/${safePdfUrl}`;
          if (typeof window !== 'undefined') {
            candidates.push(`${window.location.origin}${cleanPath}`);
          }
          candidates.push(cleanPath);
          candidates.push(getAssetUrl(safePdfUrl));
        }
      }

      let arrayBuffer = null;
      let lastErr = null;
      let serverMessage = '';
      let saw404 = false;

      const authToken = typeof window !== 'undefined' ? localStorage.getItem('bizzolution_token') : null;
      const fetchHeaders = authToken ? { Authorization: `Bearer ${authToken}` } : {};

      for (const url of [...new Set(candidates.filter(Boolean))]) {
        try {
          const isApiStream = url.includes('/api/v1/pdf-catalog/');
          const res = await fetch(url, {
            cache: 'no-cache',
            headers: isApiStream ? fetchHeaders : {},
          });
          if (res.ok) {
            const buf = await res.arrayBuffer();
            if (buf && buf.byteLength > 100) {
              const u8 = new Uint8Array(buf);
              // Verify PDF magic bytes: '%PDF' (0x25, 0x50, 0x44, 0x46)
              const isPdf = u8[0] === 0x25 && u8[1] === 0x50 && u8[2] === 0x44 && u8[3] === 0x46;
              if (isPdf) {
                arrayBuffer = buf;
                break;
              }
            }
          } else {
            if (res.status === 404) saw404 = true;
            const ct = res.headers.get('content-type') || '';
            if (ct.includes('application/json')) {
              const body = await res.json().catch(() => null);
              if (body?.message && !serverMessage) serverMessage = body.message;
            }
          }
        } catch (fetchErr) {
          lastErr = fetchErr;
        }
      }

      if (isCancelled) return;

      if (!arrayBuffer) {
        if (saw404 && serverMessage) {
          setErrorTitle('PDF File Not Uploaded Yet');
          setError(serverMessage);
        } else if (saw404) {
          setErrorTitle('PDF Not Found');
          setError(
            `The original PDF file "${fileName || title}" is not available on the server yet. Please upload/attach it in Admin PDF Catalog.`
          );
        } else {
          setErrorTitle('Unable to Load PDF');
          setError(
            `Unable to load PDF document (${lastErr?.message || 'File not reachable'}). Please check network or click Retry.`
          );
        }
        setLoading(false);
        return;
      }

      try {
        const loadTask = pdfjsLib.getDocument({
          data: new Uint8Array(arrayBuffer),
          cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/cmaps/',
          cMapPacked: true,
        });

        const doc = await loadTask.promise;
        if (isCancelled) return;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setActiveElement(null);
        setLoading(false);
      } catch (parseErr) {
        if (isCancelled) return;
        console.error('[PDF.js Parse Error]', parseErr);
        setErrorTitle('Failed to Render PDF');
        setError(`Failed to parse PDF document: ${parseErr.message || 'Corrupted file'}`);
        setLoading(false);
      }
    };

    loadPdfData();

    return () => {
      isCancelled = true;
    };
  }, [pdfUrl, catalogId, retryCount]);

  // Search across all pages in the PDF document (supports space-less queries like "A18" matching "A 18")
  const performSearch = useCallback(
    async (query) => {
      if (!pdfDoc || !query || !query.trim()) {
        setMatches([]);
        setCurrentMatchIdx(0);
        return;
      }

      setIsSearching(true);
      const cleanQ = query.trim().toLowerCase();
      const qCompact = compactSearchStr(cleanQ);
      const qAlpha = alphaNumSearchStr(cleanQ);
      const allMatches = [];

      const isTextMatch = (str) => {
        if (!str) return false;
        const sLower = str.toLowerCase();
        if (sLower.includes(cleanQ)) return true;
        if (qCompact && compactSearchStr(sLower).includes(qCompact)) return true;
        if (qAlpha.length >= 3 && alphaNumSearchStr(sLower).includes(qAlpha)) return true;
        return false;
      };

      try {
        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
          let textData = pageTextDataRef.current[pageNum];
          if (!textData) {
            const page = await pdfDoc.getPage(pageNum);
            const textContent = await page.getTextContent();
            textData = {
              page,
              items: textContent.items,
            };
            pageTextDataRef.current[pageNum] = textData;
          }

          // Check each text item (and adjacent pair on the same line) on this page
          for (let itemIdx = 0; itemIdx < textData.items.length; itemIdx++) {
            const item = textData.items[itemIdx];
            const nextItem = textData.items[itemIdx + 1];
            const sameLine =
              nextItem &&
              item.transform &&
              nextItem.transform &&
              Math.abs(item.transform[5] - nextItem.transform[5]) <= 4;
            const pairStr = sameLine ? `${item.str || ''} ${nextItem.str || ''}` : '';

            if (isTextMatch(item.str) || (pairStr && !isTextMatch(nextItem.str) && isTextMatch(pairStr))) {
              allMatches.push({
                pageNum,
                itemIdx,
                item,
                text: item.str,
              });
            }
          }
        }

        setMatches(allMatches);
        setCurrentMatchIdx(0);
      } catch (err) {
        console.error('[In-Document Search Error]', err);
      } finally {
        setIsSearching(false);
      }
    },
    [pdfDoc]
  );

  // Trigger search when inDocSearch or pdfDoc changes
  useEffect(() => {
    const timer = setTimeout(() => {
      performSearch(inDocSearch);
    }, 250);
    return () => clearTimeout(timer);
  }, [inDocSearch, performSearch]);

  // Scroll to active match
  useEffect(() => {
    if (matches.length > 0 && matches[currentMatchIdx]) {
      const matchId = `pdf-match-${currentMatchIdx}`;
      const el = document.getElementById(matchId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        // Scroll to page if element not rendered yet
        const pageEl = document.getElementById(`pdf-page-${matches[currentMatchIdx].pageNum}`);
        if (pageEl) {
          pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    }
  }, [currentMatchIdx, matches, scale]);

  const handleNextMatch = () => {
    if (matches.length === 0) return;
    setCurrentMatchIdx((prev) => (prev + 1) % matches.length);
  };

  const handlePrevMatch = () => {
    if (matches.length === 0) return;
    setCurrentMatchIdx((prev) => (prev - 1 + matches.length) % matches.length);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    performSearch(inDocSearch);
    if (onSearchChange) onSearchChange(inDocSearch);
  };

  const handleClearSearch = () => {
    setInDocSearch('');
    setMatches([]);
    setCurrentMatchIdx(0);
    if (onSearchChange) onSearchChange('');
  };

  const handleZoomIn = () => setScale((s) => Math.min(2.0, +(s + 0.15).toFixed(2)));
  const handleZoomOut = () => setScale((s) => Math.max(0.7, +(s - 0.15).toFixed(2)));
  const handleResetZoom = () => setScale(1.15);

  // Prevent keyboard shortcuts for Save (Ctrl+S / Cmd+S) and Print (Ctrl+P / Cmd+P) when viewing PDF
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 's' || e.key.toLowerCase() === 'p')) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Pre-build O(1) lookup map for availableProducts so multi-thousand-item PDFs match instantaneously
  const productLookupMap = useMemo(() => {
    const map = new Map();

    (availableProducts || []).forEach((prod) => {
      const full = String(prod.partNumber || '').toLowerCase().trim();
      const stripped = stripBrandPrefix(full);
      const compact = stripped.replace(/\s+/g, '');
      const alpha = alphaNumSearchStr(stripped);
      if (full) map.set(full, prod);
      if (stripped) map.set(stripped, prod);
      if (compact) map.set(compact, prod);
      if (alpha && alpha.length >= 2) map.set(alpha, prod);
    });
    return map;
  }, [availableProducts]);

  const handleElementInteract = useCallback(
    (elem) => {
      if (!elem) return;
      setActiveElement(elem);
      setCopiedElementKey('');

      if (elem.matchedProduct && onSelectProduct) {
        onSelectProduct(elem.matchedProduct);
        return;
      }
      if (elem.detectedPrice > 0 && elem.text && elem.text.trim().length >= 2 && onSelectProduct) {
        const effectiveBrand = brandName && brandName !== 'ALL' ? brandName : 'Industrial';
        const discPct = Number(discountPercentage) || 48;
        const mrp = elem.detectedPrice;
        const wholesalePrice = Math.round(mrp * (1 - discPct / 100));
        const cleanCode = elem.text.trim();
        onSelectProduct({
          partNumber: cleanCode.toLowerCase().startsWith(effectiveBrand.toLowerCase())
            ? cleanCode
            : `${effectiveBrand} ${cleanCode}`,
          name: `${effectiveBrand} ${cleanCode}`.slice(0, 120),
          brand: effectiveBrand,
          categoryName: 'Official PDF Catalog Item',
          dimensions: `Page ${elem.pageNum} • Official ${effectiveBrand} Price Schedule`,
          mrp,
          discountPercentage: discPct,
          wholesalePrice,
          image:
            availableProducts[0]?.image ||
            'https://cobrel.co.za/wp-content/uploads/2019/10/Classical-V-Belts-copy3.png',
          specifications: `${cleanCode} • Page ${elem.pageNum}`,
        });
      }
    },
    [onSelectProduct, brandName, discountPercentage, availableProducts]
  );

  const handleCopyElementText = useCallback(async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedElementKey(key);
      setTimeout(() => setCopiedElementKey(''), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  }, []);

  const handleSelectActiveElementAsEnquiry = useCallback(() => {
    if (!activeElement || !onSelectProduct) return;
    const effectiveBrand = brandName && brandName !== 'ALL' ? brandName : 'Industrial';
    const discPct = Number(discountPercentage) || 48;
    const mrp = activeElement.detectedPrice || 0;
    const wholesalePrice = mrp > 0 ? Math.round(mrp * (1 - discPct / 100)) : 0;
    onSelectProduct({
      partNumber: activeElement.text.slice(0, 60),
      name: `${activeElement.lineText || activeElement.text}`.slice(0, 120),
      brand: effectiveBrand,
      categoryName: `PDF Page ${activeElement.pageNum} Selection`,
      dimensions: `Selected from ${fileName || title} (Page ${activeElement.pageNum})`,
      mrp,
      discountPercentage: discPct,
      wholesalePrice,
      image:
        availableProducts[0]?.image ||
        'https://cobrel.co.za/wp-content/uploads/2019/10/Classical-V-Belts-copy3.png',
      specifications: `Line Context: ${activeElement.lineText || activeElement.text} • Page ${activeElement.pageNum}`,
    });
  }, [activeElement, onSelectProduct, brandName, discountPercentage, fileName, title, availableProducts]);

  return (
    <div
      className="flex flex-col flex-1 overflow-hidden bg-slate-900 text-white no-pdf-print"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      {/* 1. Sleek PDF Toolbar: Search, In-doc Matches, Zoom Controls & Fullscreen */}
      <div className="p-3 sm:p-4 bg-slate-950/95 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search input with Next/Prev match navigation */}
        <form
          onSubmit={handleSearchSubmit}
          className="flex items-center gap-2 flex-1 max-w-xl"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-amber-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder={`Search keywords inside PDF...`}
              value={inDocSearch}
              onChange={(e) => {
                setInDocSearch(e.target.value);
                if (onSearchChange) onSearchChange(e.target.value);
              }}
              className="w-full pl-9 pr-8 py-2 bg-slate-900 border border-slate-700/80 rounded-xl text-xs sm:text-sm font-medium text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-400"
            />
            {inDocSearch && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-2.5 top-2 p-1 rounded-lg text-slate-400 hover:text-white"
                title="Clear Search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Match counter & Next/Prev */}
          {inDocSearch && (
            <div className="flex items-center bg-slate-900 border border-slate-700/80 rounded-xl px-2 py-1.5 text-xs gap-1.5 shrink-0">
              {isSearching ? (
                <span className="text-amber-400 flex items-center gap-1 text-[11px]">
                  <Spinner size="xs" /> Searching...
                </span>
              ) : matches.length > 0 ? (
                <span className="font-extrabold text-amber-400 font-mono text-[11px]">
                  {currentMatchIdx + 1} / {matches.length}
                </span>
              ) : (
                <span className="text-slate-400 text-[11px]">0 matches</span>
              )}
              <div className="flex items-center border-l border-slate-700 pl-1 gap-0.5">
                <button
                  type="button"
                  onClick={handlePrevMatch}
                  disabled={matches.length === 0}
                  className="p-1 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-30 cursor-pointer"
                  title="Previous Match"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMatch}
                  disabled={matches.length === 0}
                  className="p-1 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-30 cursor-pointer"
                  title="Next Match"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Zoom controls & New Tab */}
        <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
          <div className="flex items-center bg-slate-900 rounded-xl border border-slate-800 p-0.5 text-slate-200">
            <button
              type="button"
              onClick={handleZoomOut}
              className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono px-2 font-bold">{Math.round(scale * 100)}%</span>
            <button
              type="button"
              onClick={handleZoomIn}
              className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              className="px-2 py-1 text-[10px] font-bold text-amber-300 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              title="Reset Zoom (Fit)"
            >
              Fit
            </button>
          </div>

          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800/80 text-amber-300 border border-slate-700 text-[11px] font-bold">
            <MousePointerClick className="w-3.5 h-3.5" />
            <span>Every element is clickable</span>
          </span>
        </div>
      </div>

      {/* Interactive Clicked Element Inspector Bar (shows context & quick actions for any clicked element) */}
      {activeElement && (
        <div className="px-3 sm:px-4 py-2 bg-indigo-950/95 border-b border-indigo-700/60 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-black text-[10px] shrink-0">
              P.{activeElement.pageNum}
            </span>
            <span className="font-bold text-white truncate" title={activeElement.lineText || activeElement.text}>
              {activeElement.text}
            </span>
            {activeElement.matchedProduct || activeElement.lineProduct ? (
              <span className="text-[10px] font-bold text-emerald-300 bg-emerald-950/70 border border-emerald-500/40 px-2 py-0.5 rounded-full shrink-0">
                Matched: {(activeElement.matchedProduct || activeElement.lineProduct).partNumber}
              </span>
            ) : activeElement.detectedPrice > 0 ? (
              <span className="text-[10px] font-bold text-amber-300 bg-amber-950/60 border border-amber-500/40 px-2 py-0.5 rounded-full shrink-0">
                MRP ₹{activeElement.detectedPrice}
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setInDocSearch(activeElement.text);
                if (onSearchChange) onSearchChange(activeElement.text);
              }}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
              title="Highlight and search this text across the entire PDF & catalog"
            >
              <Search className="w-3 h-3" />
              <span>Find All</span>
            </button>
            <button
              type="button"
              onClick={() => handleCopyElementText(activeElement.text, activeElement.key)}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
              title="Copy clicked text"
            >
              {copiedElementKey === activeElement.key ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>{copiedElementKey === activeElement.key ? 'Copied' : 'Copy'}</span>
            </button>
            {!(activeElement.matchedProduct || activeElement.lineProduct) && onSelectProduct && (
              <button
                type="button"
                onClick={handleSelectActiveElementAsEnquiry}
                className="px-2 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] inline-flex items-center gap-1 cursor-pointer"
                title="Load this element into the selection panel for quotation/enquiry"
              >
                <Tag className="w-3 h-3" />
                <span>Select</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveElement(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              title="Close element bar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 2. FULL SCROLLABLE PDF DOCUMENT CONTAINER (Download & right-click save disabled) */}
      <div
        ref={containerRef}
        onContextMenu={(e) => e.preventDefault()}
        className="relative flex-1 overflow-y-auto max-h-[820px] p-4 sm:p-6 bg-slate-950/80 flex flex-col items-center gap-6 scroll-smooth select-none"
        style={{ scrollbarWidth: 'thin', scrollbarColor: '#475569 #0f172a' }}
      >
        {loading ? (
          <div className="py-28 flex flex-col items-center justify-center gap-3 text-center">
            <Spinner size="lg" />
            <p className="text-sm font-bold text-amber-300">Rendering Official PDF Document...</p>
            <p className="text-xs text-slate-400">Loading authentic price catalog from Balumuni servers</p>
          </div>
        ) : error ? (
          <div className="py-16 px-6 max-w-md text-center bg-rose-950/40 border border-rose-800/60 rounded-3xl space-y-4">
            <AlertCircle className="w-10 h-10 text-rose-400 mx-auto" />
            <div>
              <p className="text-sm font-black text-rose-200">{errorTitle}</p>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => setRetryCount((c) => c + 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Loading PDF</span>
            </button>
          </div>
        ) : numPages > 0 ? (
          Array.from({ length: numPages }, (_, idx) => idx + 1).map((pageNum) => (
            <PdfPageRenderer
              key={`page-${pageNum}-${scale}`}
              pdfDoc={pdfDoc}
              pageNum={pageNum}
              numPages={numPages}
              scale={scale}
              searchTerm={inDocSearch}
              matches={matches}
              currentMatchIdx={currentMatchIdx}
              pageTextDataRef={pageTextDataRef}
              availableProducts={availableProducts}
              productLookupMap={productLookupMap}
              selectedProduct={selectedProduct}
              onSelectProduct={onSelectProduct}
              activeElement={activeElement}
              onElementClick={handleElementInteract}
              brandName={brandName}
              discountPercentage={discountPercentage}
            />
          ))
        ) : (
          <div className="py-20 text-center text-xs text-slate-400">
            No pages found in this document.
          </div>
        )}
      </div>

      {/* 5. Bottom Footer Info Bar */}
      <div className="p-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span className="font-semibold text-slate-300">
            {numPages} Pages • Verified Official Price Schedule
          </span>
        </div>
        {matches.length > 0 && (
          <div className="text-amber-400 font-extrabold font-mono text-[11px]">
            {matches.length} text match{matches.length > 1 ? 'es' : ''} highlighted in document
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Individual PDF Page Renderer with Real-Time Highlight Overlay Layer
 * and Clickable Product Hotspots that immediately sync to left side!
 */
const PdfPageRenderer = ({
  pdfDoc,
  pageNum,
  numPages,
  scale,
  searchTerm,
  matches,
  currentMatchIdx,
  pageTextDataRef,
  availableProducts = [],
  productLookupMap,
  selectedProduct = null,
  onSelectProduct,
  activeElement = null,
  onElementClick,
  brandName = '',
  discountPercentage = 48,
}) => {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [rendered, setRendered] = useState(false);
  const [isVisible, setIsVisible] = useState(
    pageNum <= 2 || Boolean(searchTerm && matches.some((m) => m.pageNum === pageNum))
  );
  const [viewportDims, setViewportDims] = useState({ width: 0, height: 0 });
  const [viewportObj, setViewportObj] = useState(null);
  const [pageMatches, setPageMatches] = useState([]);
  const [productHotspots, setProductHotspots] = useState([]);
  const [clickableElements, setClickableElements] = useState([]);

  // Lazy render using IntersectionObserver for high performance on multi-page catalogs
  useEffect(() => {
    if (isVisible) return;
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.disconnect();
          }
        });
      },
      { rootMargin: '400px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isVisible]);

  // When keyword searched on this page, force render immediately
  useEffect(() => {
    if (!isVisible && searchTerm && matches.some((m) => m.pageNum === pageNum)) {
      setIsVisible(true);
    }
  }, [searchTerm, matches, pageNum, isVisible]);

  // Render Page to Canvas (decoupled from search/hotspot state so canvas render is never cancelled mid-flight)
  useEffect(() => {
    let isCancelled = false;
    let renderTask = null;

    const renderPage = async () => {
      if (!isVisible || !pdfDoc) return;
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (isCancelled) return;

        const viewport = page.getViewport({ scale });
        setViewportDims({ width: viewport.width, height: viewport.height });
        setViewportObj(viewport);

        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const outputScale = window.devicePixelRatio || 1;

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(outputScale, 0, 0, outputScale, 0, 0);

        const renderContext = {
          canvasContext: ctx,
          viewport: viewport,
        };

        renderTask = page.render(renderContext);
        await renderTask.promise;

        if (isCancelled) return;

        // Fetch and cache text content BEFORE marking rendered so all clickable hotspots & elements mount immediately
        if (!pageTextDataRef.current[pageNum]) {
          try {
            const textContent = await page.getTextContent();
            if (isCancelled) return;
            pageTextDataRef.current[pageNum] = {
              page,
              items: textContent.items,
            };
          } catch (textErr) {
            console.warn(`[Page ${pageNum} Text Content Notice]`, textErr);
            pageTextDataRef.current[pageNum] = { page, items: [] };
          }
        }

        if (isCancelled) return;
        setRendered(true);
      } catch (err) {
        if (!isCancelled && err?.name !== 'RenderingCancelledException') {
          console.error(`[Page ${pageNum} Render Error]`, err);
        }
      }
    };

    renderPage();

    return () => {
      isCancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch (e) {}
      }
    };
  }, [pdfDoc, pageNum, scale, isVisible]);

  // Compute highlights and clickable hotspots after page renders or when search/products update
  useEffect(() => {
    if (!rendered || !viewportObj) return;
    const textData = pageTextDataRef.current[pageNum];
    if (!textData) return;

    const viewport = viewportObj;

    // 1. Calculate highlights for this page if searchTerm exists (supports space-less queries)
    if (searchTerm && searchTerm.trim()) {
      const cleanQ = searchTerm.trim().toLowerCase();
      const qCompact = compactSearchStr(cleanQ);
      const qAlpha = alphaNumSearchStr(cleanQ);
      const pMatches = [];

      const isTextMatch = (str) => {
        if (!str) return false;
        const sLower = str.toLowerCase();
        if (sLower.includes(cleanQ)) return true;
        if (qCompact && compactSearchStr(sLower).includes(qCompact)) return true;
        if (qAlpha.length >= 3 && alphaNumSearchStr(sLower).includes(qAlpha)) return true;
        return false;
      };

      textData.items.forEach((item, itemIdx) => {
        const nextItem = textData.items[itemIdx + 1];
        const sameLine =
          nextItem &&
          item.transform &&
          nextItem.transform &&
          Math.abs(item.transform[5] - nextItem.transform[5]) <= 4;
        const pairStr = sameLine ? `${item.str || ''} ${nextItem.str || ''}` : '';

        if (isTextMatch(item.str) || (pairStr && !isTextMatch(nextItem.str) && isTextMatch(pairStr))) {
          const rect = getItemRect(viewport, item, scale);
          if (rect) {
            const globalIdx = matches.findIndex(
              (m) => m.pageNum === pageNum && m.itemIdx === itemIdx
            );
            pMatches.push({
              rect,
              text: item.str,
              globalIdx: globalIdx >= 0 ? globalIdx : 0,
            });
          }
        }
      });
      setPageMatches(pMatches);
    } else {
      setPageMatches([]);
    }

    // 2. Calculate Column-Accurate Clickable Product Hotspots on this page
    const hotspots = [];
    const seenKeys = new Set();

    const lineMap = new Map();
    (textData.items || []).forEach((it, idx) => {
      if (!it.str || !it.str.trim()) return;
      const yKey = Math.round(it.transform[5] * 2) / 2;
      if (!lineMap.has(yKey)) lineMap.set(yKey, []);
      lineMap.get(yKey).push({ ...it, idx });
    });

    const isStopword = (s) =>
      /^(page|total|mrp|price|list|sl|no|rate|rs|inr|sr|date|qty|hsn|code|desc|description|dimensions?|standard|series|model|inch|size|w\.e\.f|applicable|gst|taxes|terms|conditions|balumuni|industrial|power|transmission|classical|wrapped|taxation|dispatch|verification|standards|brand|effective|official)$/i.test(
        s.trim()
      );

    const lookupProduct = (raw) => {
      if (!productLookupMap || !raw) return null;
      const lower = String(raw).toLowerCase().trim();
      const clean = stripBrandPrefix(lower);
      return (
        productLookupMap.get(lower) ||
        productLookupMap.get(clean) ||
        productLookupMap.get(clean.replace(/\s+/g, '')) ||
        productLookupMap.get(alphaNumSearchStr(clean)) ||
        null
      );
    };

    const linePrimaryProductMap = new Map();
    const lineDetectedPriceMap = new Map();
    const lineFullTextMap = new Map();

    lineMap.forEach((lineItems, yKey) => {
      lineItems.sort((a, b) => a.transform[4] - b.transform[4]);
      const fullLineStr = lineItems.map((it) => it.str.trim()).filter(Boolean).join(' ');
      lineFullTextMap.set(yKey, fullLineStr);

      let linePrice = 0;
      let lineFirstProd = null;
      for (let k = 0; k < lineItems.length; k++) {
        const s = lineItems[k].str.trim();
        const nextS = lineItems[k + 1]?.str?.trim() || '';
        const maybeProd = lookupProduct(`${s} ${nextS}`.trim()) || lookupProduct(s);
        if (maybeProd && !lineFirstProd) lineFirstProd = maybeProd;
        const pVal = parsePriceToken(s);
        if (pVal >= 10 && linePrice === 0) linePrice = pVal;
      }
      if (lineFirstProd) linePrimaryProductMap.set(yKey, lineFirstProd);
      if (linePrice > 0) lineDetectedPriceMap.set(yKey, linePrice);

      for (let i = 0; i < lineItems.length; i++) {
        const it = lineItems[i];
        const str = it.str.trim();
        if (isStopword(str) || str.length < 2) continue;

        const nextItem = lineItems[i + 1];
        const combinedStr = nextItem ? `${str} ${nextItem.str.trim()}` : '';

        // 1) Try O(1) lookup against extracted DB products (single token or 2-token combined)
        const matchedInAvail = lookupProduct(combinedStr) || lookupProduct(str);

        // 2) Pattern 1: Belts with or without space (A18, B65, A 18, SPA 1250, SPZ600, AX18, SPAX640, 3V200, 8V1000, PL 1270, etc.)
        const isBeltCode =
          /^([A-E]X?|SP[ABCZ]X?|[358]VX?|AA|BB|CC|P[JKLM]|1[1357]A|20A|[MT]X)\s*\d+(?:\.\d+)?$/i.test(str) ||
          /^([A-E]|SP[A-Z]|[1-9][0-9]*[A-Z]?|[358]V|[A-Z]{1,3})\s*(\d+[A-Z0-9\/\.\-]*)$/i.test(str);

        // 3) Pattern 2: Bearings, Roller Chains & Gear/Motor codes (D04B01, 16001JRX, 6205-2RSH, 22212-E1-K, 30203, 08B-1, etc.)
        const isBearingOrChainCode =
          /^D[0-9A-Z]{4,8}$/i.test(str) ||
          /^[0-9]{4,5}[A-Z0-9\-\.\/\+]*$/i.test(str) ||
          /^[0-9]{2}[A-Z]\-[0-9]+$/i.test(str) ||
          /^(NU|NJ|NUP|UC|UCP|UCF|UK|LM|HM|JL|JM|SET|FY|SY|6[0-9]{3}|7[0-9]{3}|3[0-9]{4}|2[0-9]{4}|1[0-9]{4})\s*[A-Z0-9\-\.\/\+]*$/i.test(str) ||
          /^[0-9]{3,4}[A-Z]{1,4}[0-9A-Z\/\-\.]*$/i.test(str);

        if (matchedInAvail || isBeltCode || isBearingOrChainCode) {
          // Search forward on the same line for adjacent numeric price ONLY within the same column cluster
          let priceItem = null;
          const isFennerOrBelt = /fenner|pix/i.test(brandName || '') || isBeltCode;
          for (let j = i + 1; j < Math.min(i + 4, lineItems.length); j++) {
            const candidate = lineItems[j];
            const cStr = candidate.str.trim();
            const dist = candidate.transform[4] - it.transform[4];
            if (dist > 140) break;
            // Stop scanning if we encounter another part code (crossed into next column!)
            const nextTokenIsPart =
              j > i &&
              !isStopword(cStr) &&
              !/^\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?$|^\d{2,6}(?:\.\d{1,2})?$/.test(cStr) &&
              (Boolean(lookupProduct(cStr)) ||
                /^[0-9]{4,5}[A-Z][A-Z0-9\-\.\/\+]*$/i.test(cStr) ||
                /^([A-E]X?|SP[ABCZ]X?)\s*\d+/i.test(cStr));
            if (nextTokenIsPart) break;

            if (/^\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?$|^\d{2,6}(?:\.\d{1,2})?$/.test(cStr)) {
              const numericVal = parseFloat(cStr.replace(/,/g, ''));
              if (numericVal >= 10) {
                priceItem = candidate;
                // For multi-column bearing/chain layouts, first valid price in this column is this row's MRP
                if (!isFennerOrBelt) break;
              }
            }
          }

          const r1 = getItemRect(viewport, it, scale);
          if (r1) {
            const r2 = priceItem ? getItemRect(viewport, priceItem, scale) : null;
            const minX = r2 ? Math.min(r1.x, r2.x) : r1.x;
            const maxX = r2 ? Math.max(r1.x + r1.width, r2.x + r2.width) : r1.x + r1.width + 6;
            const minY = r2 ? Math.min(r1.y, r2.y) : r1.y;
            const maxY = r2 ? Math.max(r1.y + r1.height, r2.y + r2.height) : r1.y + r1.height;

            // Keep bounding box strictly tight to the clicked text row so adjacent rows are never overlapped
            const width = Math.max(maxX - minX + 2, r1.width);
            const height = Math.max(maxY - minY, r1.height);

            const effectiveBrand = brandName && brandName !== 'ALL' ? brandName : (matchedInAvail?.brand || 'PIX');
            const rawCode = str.trim();
            const partNumber =
              matchedInAvail?.partNumber ||
              (rawCode.toLowerCase().startsWith(effectiveBrand.toLowerCase())
                ? rawCode
                : `${effectiveBrand} ${rawCode}`);

            const mrp = matchedInAvail?.mrp
              ? Number(matchedInAvail.mrp)
              : priceItem
              ? parseFloat(priceItem.str.trim().replace(/,/g, ''))
              : 0;

            if (mrp <= 0 && !matchedInAvail) continue;

            const discPct =
              matchedInAvail?.discountPercentage !== undefined && matchedInAvail?.discountPercentage !== null
                ? Number(matchedInAvail.discountPercentage)
                : Number(discountPercentage) || 48;
            const wholesalePrice = matchedInAvail?.wholesalePrice || Math.round(mrp * (1 - discPct / 100));

            const key = `${Math.round(minX / 10)}_${Math.round(minY / 6)}_${partNumber}`;
            if (!seenKeys.has(key)) {
              seenKeys.add(key);
              hotspots.push({
                product: matchedInAvail
                  ? {
                      ...matchedInAvail,
                      mrp,
                      wholesalePrice,
                      discountPercentage: discPct,
                    }
                  : {
                      partNumber,
                      name: `${effectiveBrand} ${rawCode} Industrial Component`,
                      brand: effectiveBrand,
                      categoryName: 'Official PDF Catalog Item',
                      dimensions: `Official ${effectiveBrand} Price Schedule`,
                      mrp,
                      discountPercentage: discPct,
                      wholesalePrice,
                      image:
                        availableProducts[0]?.image ||
                        'https://cobrel.co.za/wp-content/uploads/2019/10/Classical-V-Belts-copy3.png',
                      specifications: `Item Code: ${rawCode} • Official Price List Entry • Wholesale: ₹${wholesalePrice}`,
                    },
                rect: {
                  x: Math.max(0, minX - 1),
                  y: Math.max(0, minY),
                  width,
                  height,
                },
              });
            }
          }
        }
      }
    });

    // Fallback pass: ensure curated/multi-line products (e.g., 1-page motor/gear PDFs) also get hotspots
    if ((availableProducts || []).length <= 50) {
      (availableProducts || []).forEach((prod) => {
        const pClean = prod.partNumber.toLowerCase().trim();
        const pShort = pClean
          .replace(
            /^(diamond|jk\s*fenner|fenner|nbc|fag|skf|timken|siemens|pix|abb|crompton|cg|bharat\s+bijlee|bb|shanthi\s+gears|shanthi|vignesh\s+gears|vignesh|ntn)\s+/i,
            ''
          )
          .trim();
        const firstToken = pClean.split(/\s+/).slice(0, 2).join(' ');

        const itemMatches = (textData.items || []).filter((it) => {
          const s = (it.str || '').toLowerCase().trim();
          if (!s || s.length < 2) return false;
          return (
            s === pClean ||
            s === pShort ||
            (firstToken.length >= 4 && s === firstToken) ||
            (pShort.length >= 4 && s.includes(pShort))
          );
        });

        itemMatches.forEach((it) => {
          const r = getItemRect(viewport, it, scale);
          if (r) {
            const key = `${Math.round(r.x / 10)}_${Math.round(r.y / 6)}_${prod.partNumber}`;
            if (!seenKeys.has(key)) {
              seenKeys.add(key);
              hotspots.push({
                product: prod,
                rect: {
                  x: Math.max(0, r.x - 3),
                  y: Math.max(0, r.y - 2),
                  width: Math.max(r.width + 18, 80),
                  height: Math.max(r.height + 6, 18),
                },
              });
            }
          }
        });
      });
    }

    // 3. Universal Interactive Element Pass: make EVERY remaining text element on this page clickable!
    const allElements = [];
    const seenElemKeys = new Set();

    lineMap.forEach((lineItems, yKey) => {
      const lineText = lineFullTextMap.get(yKey) || '';
      const lineProduct = linePrimaryProductMap.get(yKey) || null;
      const detectedPrice = lineDetectedPriceMap.get(yKey) || 0;

      for (let idx = 0; idx < lineItems.length; idx++) {
        const it = lineItems[idx];
        const rawText = (it.str || '').trim();
        if (!rawText) continue;

        const r = getItemRect(viewport, it, scale);
        if (!r || r.width < 4 || r.height < 4) continue;

        const elemRect = {
          x: Math.max(0, r.x),
          y: Math.max(0, r.y),
          width: Math.max(r.width, 8),
          height: Math.max(r.height, 8),
        };

        // Skip only if a higher-priority product hotspot already completely covers this element
        const coveredByHotspot = hotspots.some((hs) => rectsOverlapMostly(elemRect, hs.rect, 0.55));
        if (coveredByHotspot) continue;

        const elemKey = `${pageNum}_${Math.round(elemRect.x)}_${Math.round(elemRect.y)}_${rawText.slice(0, 20)}`;
        if (seenElemKeys.has(elemKey)) continue;
        seenElemKeys.add(elemKey);

        const nextStr = lineItems[idx + 1]?.str?.trim() || '';
        const matchedProduct = lookupProduct(`${rawText} ${nextStr}`.trim()) || lookupProduct(rawText);

        // NEVER fall back to an unrelated column's lineProduct — only match exact token
        allElements.push({
          key: elemKey,
          text: rawText,
          lineText: rawText,
          pageNum,
          rect: elemRect,
          matchedProduct,
          lineProduct: matchedProduct || null,
          detectedPrice: parsePriceToken(rawText) >= 10 ? parsePriceToken(rawText) : 0,
        });
      }
    });

    setProductHotspots(hotspots);
    setClickableElements(allElements);
  }, [rendered, viewportObj, pageNum, scale, searchTerm, matches, availableProducts, productLookupMap, brandName, discountPercentage]);

  // Click on page container — strict containment hit-test so only the exact clicked item is selected
  const handlePageClick = (e) => {
    if (e.target.closest('[data-hotspot="true"]') || e.target.closest('[data-pdf-element="true"]')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    // Only match hotspots whose exact bounding box contains the click (pick smallest area if nested)
    const containingHotspots = productHotspots.filter(
      (hs) =>
        clickX >= hs.rect.x &&
        clickX <= hs.rect.x + hs.rect.width &&
        clickY >= hs.rect.y &&
        clickY <= hs.rect.y + hs.rect.height
    );

    if (containingHotspots.length > 0 && onSelectProduct) {
      containingHotspots.sort((a, b) => a.rect.width * a.rect.height - b.rect.width * b.rect.height);
      onSelectProduct(containingHotspots[0].product);
      return;
    }

    const containingElems = clickableElements.filter(
      (el) =>
        clickX >= el.rect.x &&
        clickX <= el.rect.x + el.rect.width &&
        clickY >= el.rect.y &&
        clickY <= el.rect.y + el.rect.height
    );
    if (containingElems.length > 0 && onElementClick) {
      containingElems.sort((a, b) => a.rect.width * a.rect.height - b.rect.width * b.rect.height);
      onElementClick(containingElems[0]);
    }
  };

  return (
    <div
      ref={containerRef}
      id={`pdf-page-${pageNum}`}
      onClick={handlePageClick}
      className="relative rounded-2xl bg-white shadow-2xl border border-slate-700/80 overflow-hidden transition-all duration-200 cursor-pointer"
      style={{
        width: viewportDims.width ? `${viewportDims.width}px` : 'auto',
        minHeight: viewportDims.height ? `${viewportDims.height}px` : '600px',
      }}
    >
      {/* 1. Canvas Layer with Lazy Render */}
      {isVisible ? (
        <canvas ref={canvasRef} className="block select-none mx-auto" />
      ) : (
        <div
          className="flex items-center justify-center text-slate-400 text-xs font-mono"
          style={{ width: '100%', minHeight: viewportDims.height || '600px' }}
        >
          Page {pageNum}
        </div>
      )}

      {/* 2A. UNIVERSAL CLICKABLE ELEMENT LAYER (Every heading, cell, code, spec, price & text in the PDF) */}
      {rendered && isVisible && clickableElements.length > 0 && (
        <div className="absolute inset-0 z-[15] pointer-events-none">
          {clickableElements.map((el) => {
            const isActive = activeElement?.key === el.key;
            return (
              <div
                key={el.key}
                data-pdf-element="true"
                role="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onElementClick) onElementClick(el);
                }}
                style={{
                  position: 'absolute',
                  left: `${el.rect.x}px`,
                  top: `${el.rect.y}px`,
                  width: `${el.rect.width}px`,
                  height: `${el.rect.height}px`,
                }}
                title={
                  el.matchedProduct
                    ? `Click to select ${el.matchedProduct.partNumber} (MRP ₹${el.matchedProduct.mrp})`
                    : el.lineProduct
                    ? `${el.text} • Click to select ${el.lineProduct.partNumber}`
                    : `${el.text} (Click to inspect, search, or select)`
                }
                className={`pointer-events-auto cursor-pointer rounded-[2px] transition-colors duration-100 ${
                  isActive
                    ? 'ring-2 ring-amber-500 bg-amber-400/25 z-25'
                    : 'hover:ring-1 hover:ring-amber-400/70 hover:bg-amber-300/15'
                }`}
              />
            );
          })}
        </div>
      )}

      {/* 2B. REAL-TIME COLUMN-ACCURATE CLICKABLE PRODUCT HOTSPOTS OVER PDF (Clean, unblemished PDF) */}
      {rendered && isVisible && productHotspots.length > 0 && (
        <div className="absolute inset-0 z-20 pointer-events-none">
          {productHotspots.map((hs, idx) => {
            const isSelected =
              selectedProduct?.partNumber === hs.product.partNumber &&
              Number(selectedProduct?.mrp || 0) === Number(hs.product.mrp || 0);
            return (
              <div
                key={`page-${pageNum}-hotspot-${idx}-${hs.product.partNumber}`}
                data-hotspot="true"
                role="button"
                tabIndex={-1}
                title={`Click to select ${hs.product.partNumber}${hs.product.mrp ? ` • MRP ₹${hs.product.mrp}` : ''}${hs.product.wholesalePrice ? ` • Net ₹${hs.product.wholesalePrice}` : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onSelectProduct) {
                    onSelectProduct(hs.product);
                  }
                }}
                style={{
                  position: 'absolute',
                  left: `${hs.rect.x}px`,
                  top: `${hs.rect.y}px`,
                  width: `${hs.rect.width}px`,
                  height: `${hs.rect.height}px`,
                }}
                className={`pointer-events-auto cursor-pointer rounded transition-colors duration-150 ${
                  isSelected
                    ? 'ring-2 ring-blue-600 bg-blue-500/15 shadow-sm z-30'
                    : 'hover:ring-1 hover:ring-blue-400/70 hover:bg-blue-400/10 z-10'
                }`}
              />
            );
          })}
        </div>
      )}

      {/* 3. REAL-TIME HIGHLIGHT OVERLAY LAYER */}
      {rendered && isVisible && pageMatches.length > 0 && (
        <div className="absolute inset-0 pointer-events-none z-10">
          {pageMatches.map((m, idx) => {
            const isCurrent = m.globalIdx === currentMatchIdx;
            return (
              <div
                key={`page-${pageNum}-match-${idx}`}
                id={`pdf-match-${m.globalIdx}`}
                style={{
                  position: 'absolute',
                  left: `${m.rect.x}px`,
                  top: `${m.rect.y}px`,
                  width: `${m.rect.width}px`,
                  height: `${m.rect.height}px`,
                }}
                className={`rounded-sm transition-all duration-200 pointer-events-auto ${
                  isCurrent
                    ? 'bg-amber-400/80 ring-4 ring-amber-500 shadow-[0_0_18px_rgba(245,158,11,0.9)] z-30 animate-pulse'
                    : 'bg-yellow-300/50 border border-yellow-500 hover:bg-yellow-400/70 z-20'
                }`}
                title={`Match for "${searchTerm}": ${m.text}`}
              />
            );
          })}
        </div>
      )}

      {/* 3. Page Number Watermark Badge at bottom */}
      <div className="absolute bottom-2 right-3 px-2 py-0.5 rounded-md bg-slate-950/70 text-slate-300 font-mono text-[10px] font-bold pointer-events-none shadow-xs border border-white/10">
        Page {pageNum} of {numPages}
      </div>
    </div>
  );
};
