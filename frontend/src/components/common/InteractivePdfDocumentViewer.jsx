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
    const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
    const fontHeight = Math.hypot(tx[2], tx[3]);
    const x = tx[4];
    const y = tx[5] - fontHeight;
    const width = (item.width || 0) * scale;
    const height = Math.max(fontHeight, 10);
    return { x, y, width, height };
  } catch (err) {
    return null;
  }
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

  // Viewer options
  const [scale, setScale] = useState(1.15);
  const [inDocSearch, setInDocSearch] = useState(searchTerm || '');
  const [isSearching, setIsSearching] = useState(false);
  const [matches, setMatches] = useState([]);
  const [currentMatchIdx, setCurrentMatchIdx] = useState(0);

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
    if (!pdfUrl && !catalogId) {
        if (!isCancelled) {
          setError('PDF Not Found');
          setLoading(false);
        }
        return;
      }

      // Build candidate URLs to try in order (prioritize reliable backend streaming endpoint when catalogId is provided)
      const candidates = [];

      if (catalogId) {
        candidates.push(`${API_BASE_URL}/pdf-catalog/${catalogId}/file`);
        if (typeof window !== 'undefined') {
          candidates.push(`${window.location.origin}/api/v1/pdf-catalog/${catalogId}/file`);
        }
      }

      if (pdfUrl.startsWith('http://') || pdfUrl.startsWith('https://')) {
        candidates.push(pdfUrl);
        if (pdfUrl.includes('/uploads/')) {
          const uploadFile = pdfUrl.split('/uploads/').pop();
          if (uploadFile && typeof window !== 'undefined') {
            candidates.push(`${window.location.origin}/uploads/${uploadFile}`);
            candidates.push(getAssetUrl(`/uploads/${uploadFile}`));
          }
        }
      } else if (pdfUrl.startsWith('/uploads/') || pdfUrl.includes('uploads/')) {
        // Uploaded file on backend - prioritize same-origin proxy & backend asset URL
        if (typeof window !== 'undefined') {
          candidates.push(`${window.location.origin}${pdfUrl.startsWith('/') ? pdfUrl : `/${pdfUrl}`}`);
        }
        candidates.push(getAssetUrl(pdfUrl));
        candidates.push(pdfUrl);
      } else {
        // Static public asset
        const cleanPath = pdfUrl.startsWith('/') ? pdfUrl : `/${pdfUrl}`;
        if (typeof window !== 'undefined') {
          candidates.push(`${window.location.origin}${cleanPath}`);
        }
        candidates.push(cleanPath);
        candidates.push(getAssetUrl(pdfUrl));
      }

      let arrayBuffer = null;
      let lastErr = null;

      for (const url of candidates) {
        if (!url) continue;
        try {
          const res = await fetch(url, { cache: 'no-cache' });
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
          }
        } catch (fetchErr) {
          lastErr = fetchErr;
        }
      }

      if (isCancelled) return;

      if (!arrayBuffer) {
        setError(
          `Unable to load PDF document (${lastErr?.message || 'File not reachable'}). Please check network or click retry.`
        );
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
        setLoading(false);
      } catch (parseErr) {
        if (isCancelled) return;
        console.error('[PDF.js Parse Error]', parseErr);
        setError(`Failed to parse PDF document: ${parseErr.message || 'Corrupted file'}`);
        setLoading(false);
      }
    };

    loadPdfData();

    return () => {
      isCancelled = true;
    };
  }, [pdfUrl, catalogId]);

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
    const stripPrefix = (val) =>
      String(val || '')
        .toLowerCase()
        .replace(
          /^(diamond|jk\s*fenner|fenner|nbc|fag|skf|timken|siemens|pix|abb|crompton|cg|bharat\s+bijlee|bb|shanthi\s+gears|shanthi|vignesh\s+gears|vignesh|ntn)\s+/i,
          ''
        )
        .trim();

    (availableProducts || []).forEach((prod) => {
      const full = String(prod.partNumber || '').toLowerCase().trim();
      const stripped = stripPrefix(full);
      const compact = stripped.replace(/\s+/g, '');
      if (full) map.set(full, prod);
      if (stripped) map.set(stripped, prod);
      if (compact) map.set(compact, prod);
    });
    return map;
  }, [availableProducts]);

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
            <span>Click any product to select</span>
          </span>
        </div>
      </div>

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
          <div className="py-20 px-6 max-w-md text-center bg-rose-950/40 border border-rose-800/60 rounded-3xl space-y-4">
            <AlertCircle className="w-10 h-10 text-rose-400 mx-auto" />
            <div>
              <p className="text-sm font-black text-rose-200">PDF Not Found</p>
              <p className="text-xs text-slate-400 mt-1">{error}</p>
            </div>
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
        setRendered(true);

        // Fetch text content if not already cached
        if (!pageTextDataRef.current[pageNum]) {
          const textContent = await page.getTextContent();
          pageTextDataRef.current[pageNum] = {
            page,
            items: textContent.items,
          };
        }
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
      const clean = String(raw)
        .toLowerCase()
        .replace(
          /^(diamond|jk\s*fenner|fenner|nbc|fag|skf|timken|siemens|pix|abb|crompton|cg|bharat\s+bijlee|bb|shanthi\s+gears|shanthi|vignesh\s+gears|vignesh|ntn)\s+/i,
          ''
        )
        .trim();
      return (
        productLookupMap.get(String(raw).toLowerCase().trim()) ||
        productLookupMap.get(clean) ||
        productLookupMap.get(clean.replace(/\s+/g, '')) ||
        null
      );
    };

    lineMap.forEach((lineItems) => {
      lineItems.sort((a, b) => a.transform[4] - b.transform[4]);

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
          // Search forward on the same line for adjacent numeric price (comma-aware, bounded column distance)
          let priceItem = null;
          let lastIdx = i;
          const isFennerOrBelt = /fenner|pix/i.test(brandName || '') || isBeltCode;
          for (let j = i + 1; j < Math.min(i + 5, lineItems.length); j++) {
            const candidate = lineItems[j];
            const cStr = candidate.str.trim();
            const dist = candidate.transform[4] - it.transform[4];
            if (dist > 180) break;
            if (/^\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?$|^\d{2,6}(?:\.\d{1,2})?$/.test(cStr)) {
              const numericVal = parseFloat(cStr.replace(/,/g, ''));
              if (numericVal >= 10) {
                priceItem = candidate;
                lastIdx = j;
                // For Diamond / Bearings / 3-column layouts, first valid MRP after part/dims is the unit MRP
                if (!isFennerOrBelt) break;
              }
            }
          }
          if (lastIdx > i) i = lastIdx;

          const r1 = getItemRect(viewport, it, scale);
          if (r1) {
            const r2 = priceItem ? getItemRect(viewport, priceItem, scale) : null;
            const minX = r2 ? Math.min(r1.x, r2.x) : r1.x;
            const maxX = r2 ? Math.max(r1.x + r1.width, r2.x + r2.width) : r1.x + r1.width + 45;
            const minY = r2 ? Math.min(r1.y, r2.y) : r1.y;
            const maxY = r2 ? Math.max(r1.y + r1.height, r2.y + r2.height) : r1.y + r1.height;

            const width = Math.max(maxX - minX + 8, 55);
            const height = Math.max(maxY - minY + 4, 16);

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
                  x: Math.max(0, minX - 3),
                  y: Math.max(0, minY - 2),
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

    setProductHotspots(hotspots);
  }, [rendered, viewportObj, pageNum, scale, searchTerm, matches, availableProducts, productLookupMap, brandName, discountPercentage]);

  // Click on page container to select nearest product cell
  const handlePageClick = (e) => {
    if (e.target.closest('[data-hotspot="true"]')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const closest = productHotspots.find(
      (hs) =>
        clickX >= hs.rect.x - 8 &&
        clickX <= hs.rect.x + hs.rect.width + 8 &&
        clickY >= hs.rect.y - 6 &&
        clickY <= hs.rect.y + hs.rect.height + 6
    );

    if (closest && onSelectProduct) {
      onSelectProduct(closest.product);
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

      {/* 2. REAL-TIME COLUMN-ACCURATE CLICKABLE PRODUCT HOTSPOTS OVER PDF (Clean, unblemished PDF) */}
      {rendered && isVisible && productHotspots.length > 0 && (
        <div className="absolute inset-0 z-20 pointer-events-none">
          {productHotspots.map((hs, idx) => {
            const isSelected = selectedProduct?.partNumber === hs.product.partNumber;
            return (
              <div
                key={`page-${pageNum}-hotspot-${idx}-${hs.product.partNumber}`}
                data-hotspot="true"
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
                    : 'hover:ring-1 hover:ring-blue-400/60 hover:bg-blue-400/10 z-10'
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
