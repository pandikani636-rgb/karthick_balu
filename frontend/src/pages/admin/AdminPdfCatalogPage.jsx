import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FileText,
  UploadCloud,
  CheckCircle2,
  Trash2,
  Search,
  Eye,
  Layers,
  Sparkles,
  ArrowRight,
  Download,
  AlertCircle,
  FolderTree,
  RotateCw,
  ExternalLink,
  ShieldCheck,
  X,
  Files,
  Power,
  Check,
  Percent,
  Tag,
  Edit3,
  Save,
  Lock,
  Globe,
} from 'lucide-react';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Spinner } from '../../components/common/Spinner';
import { AdminPdfArchive } from '../../components/admin/AdminPdfArchive';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { showSuccessAlert, showErrorAlert, showConfirmDialog, showToast } from '../../utils/alerts';
import { extractPdfTextInBrowser } from '../../utils/pdfExtractor';
import {
  getCatalogStreamUrl,
  shouldUseChunkedUpload,
  uploadPdfFileChunked,
} from '../../utils/pdfUploadHelper';

const FALLBACK_IMAGE = 'https://cobrel.co.za/wp-content/uploads/2019/10/Classical-V-Belts-copy3.png';

const FOURTEEN_BRANDS = [
  'PIX',
  'JK Fenner',
  'Diamond',
  'NBC',
  'FAG',
  'SKF',
  'Timken',
  'NTN',
  'Siemens',
  'Crompton',
  'ABB',
  'Bharat Bijlee',
  'Shanthi Gears',
  'Vignesh Gears',
];

export const AdminPdfCatalogPage = () => {
  const [catalogs, setCatalogs] = useState([]);
  const [activeCatalog, setActiveCatalog] = useState(null);
  const [selectedCatalogFilter, setSelectedCatalogFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  // Multi-PDF upload state
  const [pdfFiles, setPdfFiles] = useState([]);
  const [catalogTitle, setCatalogTitle] = useState('');
  const [uploadBrand, setUploadBrand] = useState('');
  const [uploadDiscount, setUploadDiscount] = useState('48');
  const [editingCatalogId, setEditingCatalogId] = useState(null);
  const [editingDiscountValue, setEditingDiscountValue] = useState('');
  const [editingBrandValue, setEditingBrandValue] = useState('');
  const [savingDiscount, setSavingDiscount] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const [selectedUploadCategory, setSelectedUploadCategory] = useState('');
  const [availableCategories, setAvailableCategories] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMainTab = searchParams.get('tab') === 'admin_only' ? 'ADMIN_ONLY' : 'PUBLIC';
  const [activeMainTab, setActiveMainTab] = useState(initialMainTab);
  const [uploadIsAdminOnly, setUploadIsAdminOnly] = useState(initialMainTab === 'ADMIN_ONLY');
  const [visibilityFilter, setVisibilityFilter] = useState(initialMainTab === 'ADMIN_ONLY' ? 'ADMIN_ONLY' : 'ALL'); // 'ALL' | 'PUBLIC' | 'ADMIN_ONLY'

  useEffect(() => {
    if (searchParams.get('tab') === 'admin_only') {
      setActiveMainTab('ADMIN_ONLY');
      setVisibilityFilter('ADMIN_ONLY');
      setUploadIsAdminOnly(true);
    }
  }, [searchParams]);
  const [togglingAdminOnlyId, setTogglingAdminOnlyId] = useState(null);
  const [reprocessingId, setReprocessingId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [attachingPdfId, setAttachingPdfId] = useState(null);
  const [attachingProgress, setAttachingProgress] = useState('');
  const [uploadError, setUploadError] = useState('');

  // Search across extracted products
  const [search, setSearch] = useState('');
  const [previewPdfModal, setPreviewPdfModal] = useState(null);
  const fileInputRef = useRef(null);

  const fetchCatalogs = async (catalogIdFilter = selectedCatalogFilter) => {
    setLoading(true);
    try {
      const activeParams = catalogIdFilter && catalogIdFilter !== 'ALL' ? { catalogId: catalogIdFilter } : {};
      const [adminListRes, activeRes, catsRes] = await Promise.all([
        api.get('/pdf-catalog/admin'),
        api.get('/pdf-catalog', { params: activeParams }),
        api.get('/categories').catch(() => ({ data: { data: [] } })),
      ]);

      if (adminListRes.data?.success) {
        setCatalogs(adminListRes.data.data || []);
      }
      if (activeRes.data?.success) {
        setActiveCatalog(activeRes.data.data);
      }
      if (catsRes?.data?.data) {
        setAvailableCategories(catsRes.data.data);
      }
    } catch (err) {
      console.error('[PDF Catalog Fetch Error]', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCatalogs(selectedCatalogFilter);
  }, [selectedCatalogFilter]);

  const handleCatalogFilterChange = (filterId) => {
    setSelectedCatalogFilter(filterId);
  };

  const handleToggleAdminOnly = async (catalogId) => {
    setTogglingAdminOnlyId(catalogId);
    try {
      const res = await api.patch(`/pdf-catalog/admin/toggle-admin-only/${catalogId}`);
      if (res.data?.success) {
        showToast(res.data.message || 'Visibility updated');
        fetchCatalogs(selectedCatalogFilter);
      }
    } catch (err) {
      showErrorAlert('Update Failed', err.response?.data?.message || err.message);
    } finally {
      setTogglingAdminOnlyId(null);
    }
  };

  // Add multiple files from file picker
  const handleFilesChange = (e) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;
    addFiles(selected);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Drag and drop handlers
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const droppedFiles = Array.from(e.dataTransfer.files || []);
    if (droppedFiles.length === 0) return;
    addFiles(droppedFiles);
  };

  const addFiles = (incomingFiles) => {
    const validFiles = [];
    const invalidFiles = [];

    const allowedExts = ['.pdf'];

    incomingFiles.forEach((file) => {
      const lower = file.name.toLowerCase();
      const isAllowed = allowedExts.some((ext) => lower.endsWith(ext)) || file.type === 'application/pdf';
      if (isAllowed) {
        validFiles.push(file);
      } else {
        invalidFiles.push(file.name);
      }
    });

    if (invalidFiles.length > 0) {
      setUploadError(`Skipped unsupported files: ${invalidFiles.join(', ')}`);
    } else {
      setUploadError('');
    }

    if (validFiles.length > 0) {
      setPdfFiles((prev) => {
        const existingSignatures = new Set(prev.map((f) => `${f.name}-${f.size}`));
        const filtered = validFiles.filter((f) => !existingSignatures.has(`${f.name}-${f.size}`));
        return [...prev, ...filtered];
      });

      if (!catalogTitle && validFiles.length === 1 && pdfFiles.length === 0) {
        setCatalogTitle(validFiles[0].name.replace(/\.[a-zA-Z0-9]+$/i, ''));
      }
    }
  };

  const removePdfFile = (index) => {
    setPdfFiles((prev) => prev.filter((_, i) => i !== index));
    if (pdfFiles.length <= 1) {
      setCatalogTitle('');
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (pdfFiles.length === 0) {
      setUploadError('Please select at least one PDF file to upload.');
      return;
    }

    setUploading(true);
    setUploadError('');
    setUploadProgressText('Preparing PDF files...');

    const catObj = selectedUploadCategory
      ? availableCategories.find((c) => c._id === selectedUploadCategory)
      : null;

    const resetFormAndRefresh = () => {
      setPdfFiles([]);
      setCatalogTitle('');
      setUploadBrand('');
      setUploadDiscount('48');
      setUploadIsAdminOnly(activeMainTab === 'ADMIN_ONLY');
      setSelectedUploadCategory('');
      setSelectedCatalogFilter('ALL');
      fetchCatalogs('ALL');
    };

    try {
      const hasLargeFile = pdfFiles.some((f) => shouldUseChunkedUpload(f));

      // Fast path for small batches (all <= 700KB): single multipart upload
      if (!hasLargeFile && pdfFiles.length <= 2) {
        try {
          const formData = new FormData();
          pdfFiles.forEach((file) => formData.append('pdfs', file));
          if (catalogTitle && pdfFiles.length === 1) formData.append('title', catalogTitle);
          if (catObj) {
            formData.append('categoryId', catObj._id);
            formData.append('categoryName', catObj.name);
          }
          if (uploadBrand) formData.append('brand', uploadBrand);
          if (uploadDiscount) formData.append('discountPercentage', uploadDiscount);
          formData.append('isAdminOnly', uploadIsAdminOnly ? 'true' : 'false');
          formData.append('fileType', uploadIsAdminOnly ? 'internal_doc' : 'catalog');

          setUploadProgressText('Uploading & Storing PDF on Server...');
          const res = await api.post('/pdf-catalog/upload', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });

          if (res.data?.success) {
            await showSuccessAlert(
              uploadIsAdminOnly ? 'Admin Only Document Uploaded!' : 'PDF Catalogs Uploaded & Extracted!',
              uploadIsAdminOnly
                ? 'This document is marked as Private / Admin Only and its full PDF is stored securely.'
                : (res.data.message || 'All uploaded PDF documents and their complete original PDFs are now live on the Products page.')
            );
            resetFormAndRefresh();
            return;
          }
        } catch (directErr) {
          console.warn('[Direct PDF Upload fallback to chunked upload]', directErr.message);
        }
      }

      // Reliable chunked binary upload (512KB chunks): preserves 100% of every PDF even behind 1MB/4.5MB proxies
      let totalImportedProducts = 0;
      for (let i = 0; i < pdfFiles.length; i++) {
        const file = pdfFiles[i];
        let extractedText = '';
        try {
          setUploadProgressText(`Analyzing PDF ${i + 1}/${pdfFiles.length}...`);
          const extracted = await extractPdfTextInBrowser(file, (percent) => {
            setUploadProgressText(`Preparing PDF ${i + 1}/${pdfFiles.length} (${percent}%)...`);
          });
          extractedText = extracted?.text || '';
        } catch (extractErr) {
          console.warn(`[Browser PDF Pre-Extract Notice for ${file.name}]`, extractErr.message);
        }

        const res = await uploadPdfFileChunked({
          file,
          extractedText,
          metadata: {
            title: catalogTitle && pdfFiles.length === 1 ? catalogTitle : file.name.replace(/\.pdf$/i, ''),
            categoryId: catObj?._id || null,
            categoryName: catObj?.name || '',
            brand: uploadBrand || undefined,
            discountPercentage: uploadDiscount ? Number(uploadDiscount) : 48,
            isAdminOnly: uploadIsAdminOnly,
            fileType: uploadIsAdminOnly ? 'internal_doc' : 'catalog',
          },
          onProgress: (percent) => {
            setUploadProgressText(`Uploading PDF ${i + 1}/${pdfFiles.length}: ${percent}%`);
          },
        });

        totalImportedProducts += Number(res.data?.grandTotalProducts || res.data?.data?.totalProducts || 0);
      }

      await showSuccessAlert(
        uploadIsAdminOnly ? 'Admin Only Document Uploaded!' : 'PDF Catalogs Uploaded & Stored!',
        uploadIsAdminOnly
          ? 'The complete PDF file is stored securely in the Admin Private Vault.'
          : `Successfully uploaded & stored ${pdfFiles.length} PDF catalog(s) (${totalImportedProducts} products extracted). All original PDFs are now viewable and interactive on the Products page!`
      );
      resetFormAndRefresh();
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'PDF upload failed';
      setUploadError(msg);
      showErrorAlert('Upload Error', msg);
    } finally {
      setUploading(false);
      setUploadProgressText('');
    }
  };

  // Attach or replace the full binary PDF file on an existing catalog record without losing its products/discounts
  const handleAttachPdfFile = async (catalogId, file) => {
    if (!catalogId || !file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      showErrorAlert('Invalid File', 'Please select a valid PDF (.pdf) file.');
      return;
    }

    setAttachingPdfId(catalogId);
    setAttachingProgress('Uploading 0%...');
    try {
      let res;
      if (!shouldUseChunkedUpload(file)) {
        try {
          const formData = new FormData();
          formData.append('pdf', file);
          res = await api.post(`/pdf-catalog/admin/${catalogId}/file`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
        } catch {
          res = await uploadPdfFileChunked({
            file,
            catalogId,
            onProgress: (pct) => setAttachingProgress(`Uploading ${pct}%...`),
          });
        }
      } else {
        res = await uploadPdfFileChunked({
          file,
          catalogId,
          onProgress: (pct) => setAttachingProgress(`Uploading ${pct}%...`),
        });
      }

      if (res?.data?.success || res?.success) {
        showToast(res?.data?.message || res?.message || 'PDF file attached successfully!');
        await fetchCatalogs(selectedCatalogFilter);
      }
    } catch (err) {
      showErrorAlert('Attach PDF Failed', err.response?.data?.message || err.message || 'Could not upload PDF file.');
    } finally {
      setAttachingPdfId(null);
      setAttachingProgress('');
    }
  };

  const handleToggleActive = async (id, currentStatus) => {
    setTogglingId(id);
    try {
      const res = await api.patch(`/pdf-catalog/admin/toggle-active/${id}`);
      if (res.data?.success) {
        showToast(res.data.message);
        fetchCatalogs();
      }
    } catch (err) {
      showErrorAlert('Error', err.response?.data?.message || err.message);
    } finally {
      setTogglingId(null);
    }
  };

  const handleSaveCatalogDiscount = async (id) => {
    setSavingDiscount(true);
    try {
      const res = await api.patch(`/pdf-catalog/admin/update-discount/${id}`, {
        discountPercentage: Number(editingDiscountValue),
        brand: editingBrandValue || undefined,
      });
      if (res.data?.success) {
        showToast(res.data.message || 'Discount updated and product prices recalculated!');
        setEditingCatalogId(null);
        fetchCatalogs();
      }
    } catch (err) {
      showErrorAlert('Update Failed', err.response?.data?.message || err.message);
    } finally {
      setSavingDiscount(false);
    }
  };

  const handleSaveCatalogPricing = async (id, discountPercentage, brand) => {
    setSavingDiscount(true);
    try {
      const res = await api.patch(`/pdf-catalog/admin/update-discount/${id}`, {
        discountPercentage: Number(discountPercentage),
        brand: brand || undefined,
      });
      if (res.data?.success) {
        showToast(res.data.message || 'Discount updated and product prices recalculated!');
        await fetchCatalogs();
        return true;
      }
      return false;
    } catch (err) {
      showErrorAlert('Update Failed', err.response?.data?.message || err.message);
      return false;
    } finally {
      setSavingDiscount(false);
    }
  };

  const handleReprocess = async (id) => {
    setReprocessingId(id);
    try {
      const res = await api.post(`/pdf-catalog/admin/reprocess/${id}`);
      if (res.data?.success) {
        showToast('Catalog reprocessed with internet images');
        fetchCatalogs();
      }
    } catch (err) {
      showErrorAlert('Reprocess Error', err.response?.data?.message || err.message);
    } finally {
      setReprocessingId(null);
    }
  };

  const handleDelete = async (id, title) => {
    const confirmed = await showConfirmDialog(
      `Delete "${title}"?`,
      'This permanently deletes the uploaded PDF and all products extracted from it.'
    );
    if (!confirmed) return;

    try {
      await api.delete(`/pdf-catalog/admin/${id}`);
      showToast('Catalog deleted successfully');
      await fetchCatalogs();
    } catch (err) {
      showErrorAlert('Error', err.response?.data?.message || err.message);
    }
  };

  const handleSaveCatalogTitle = async (id, title) => {
    try {
      const res = await api.patch(`/pdf-catalog/admin/${id}`, { title });
      if (!res.data?.success) {
        throw new Error(res.data?.message || 'Could not update PDF details.');
      }
      showToast(res.data.message || 'PDF details updated successfully.');
      await fetchCatalogs();
      return true;
    } catch (err) {
      showErrorAlert('Update Failed', err.response?.data?.message || err.message);
      return false;
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const totalActiveCatalogsCount = catalogs.filter((c) => c.isActive && !c.isAdminOnly).length;
  const filteredCatalogs = catalogs.filter((c) => {
    if (visibilityFilter === 'ADMIN_ONLY') return c.isAdminOnly === true;
    if (visibilityFilter === 'PUBLIC') return c.isAdminOnly !== true;
    return true;
  });

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Primary Section Switcher: Public Catalogs vs Admin Private Files Vault */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-200/90 rounded-2xl max-w-fit shadow-xs">
          <button
            type="button"
            onClick={() => {
              setActiveMainTab('PUBLIC');
              setVisibilityFilter('ALL');
              setUploadIsAdminOnly(false);
              setSearchParams({});
            }}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
              activeMainTab === 'PUBLIC'
                ? 'bg-white text-navy shadow-md ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-navy hover:bg-white/50'
            }`}
          >
            <Globe className="w-4 h-4 text-blue-600" />
            <span>🌐 Public Product Catalogs (Customer Storefront)</span>
            <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-900 text-[10px] font-black">
              {catalogs.filter((c) => !c.isAdminOnly).length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveMainTab('ADMIN_ONLY');
              setVisibilityFilter('ADMIN_ONLY');
              setUploadIsAdminOnly(true);
              setSearchParams({ tab: 'admin_only' });
            }}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
              activeMainTab === 'ADMIN_ONLY'
                ? 'bg-purple-700 text-white shadow-md shadow-purple-700/20'
                : 'text-slate-600 hover:text-purple-700 hover:bg-white/50'
            }`}
          >
            <Lock className="w-4 h-4 text-amber-300" />
            <span>🔒 Admin Private PDFs (Internal Vault)</span>
            <span className="px-2 py-0.5 rounded-full bg-purple-900/60 text-white text-[10px] font-black">
              {catalogs.filter((c) => c.isAdminOnly).length}
            </span>
          </button>
        </div>

        <Link
          to="/services"
          target="_blank"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-navy text-accent font-bold text-xs hover:bg-navy-dark transition-smooth shadow-xs shrink-0"
        >
          <span>View User Products Page</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Uploaded PDF Files Shown First at the Top of Page */}
      <AdminPdfArchive
        catalogs={catalogs}
        loading={loading}
        activeMainTab={activeMainTab}
        visibilityFilter={visibilityFilter}
        onVisibilityFilterChange={setVisibilityFilter}
        onDelete={handleDelete}
        onSaveTitle={handleSaveCatalogTitle}
        onSavePricing={handleSaveCatalogPricing}
        onToggleAdminOnly={handleToggleAdminOnly}
        onToggleActive={handleToggleActive}
        onReprocess={handleReprocess}
        onAttachPdf={handleAttachPdfFile}
        attachingPdfId={attachingPdfId}
        attachingProgress={attachingProgress}
        togglingAdminOnlyId={togglingAdminOnlyId}
        togglingId={togglingId}
        reprocessingId={reprocessingId}
        brands={FOURTEEN_BRANDS}
      />

      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-primary/10 text-primary">
              <Files className="w-5 h-5" />
            </span>
            <span className="text-xs font-black uppercase tracking-wider text-primary">
              Multi-PDF Industrial Catalog Management
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-navy mt-1">
            Upload &amp; Manage Multiple Manufacturer PDF Catalogs
          </h2>
          <p className="text-xs text-secondaryText mt-1 max-w-3xl">
            Upload multiple PDF price lists at once (e.g. PIX, JK Fenner, SKF, NBC, Diamond). The system automatically parses all products, categories, part numbers, and MRPs, fetches genuine images from the web, and keeps all catalogs simultaneously active and clickable on the user Products page.
          </p>
        </div>
      </div>

      {/* Admin Private Vault Mode Banner */}
      {activeMainTab === 'ADMIN_ONLY' && (
        <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-purple-950 text-white rounded-3xl p-6 sm:p-7 shadow-md border border-purple-800 animate-fadeIn">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-purple-500/20 text-purple-300 rounded-2xl border border-purple-400/30">
                <Lock className="w-6 h-6 text-amber-400" />
              </div>
              <div>
                <span className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                  Admin Confidential PDF Vault
                </span>
                <h3 className="text-lg sm:text-xl font-black text-white">
                  Admin Private PDF Files
                </h3>
                <p className="text-xs text-purple-200 mt-0.5 max-w-2xl">
                  Upload confidential PDF files. These files are visible only to administrators and are never exposed to website visitors.
                </p>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-xl bg-purple-800/80 border border-purple-500 text-amber-300 font-black text-xs shrink-0 flex items-center gap-1.5 shadow-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>100% Private to Admin</span>
            </span>
          </div>
        </div>
      )}

      {/* Upload Card with Drag & Drop */}
      <div className={`rounded-3xl p-6 sm:p-8 border shadow-xs space-y-6 ${
        activeMainTab === 'ADMIN_ONLY' ? 'bg-white border-purple-200' : 'bg-white border-slate-200'
      }`}>
        <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row justify-between sm:items-center gap-2">
          <div>
            <h3 className="text-base font-black text-navy flex items-center gap-2">
              {activeMainTab === 'ADMIN_ONLY' ? (
                <>
                  <Lock className="w-5 h-5 text-purple-600" />
                  <span>Upload Confidential Admin Document (Private Vault)</span>
                </>
              ) : (
                <>
                  <UploadCloud className="w-5 h-5 text-accent" />
                  <span>Upload One or Multiple PDF Catalogs</span>
                </>
              )}
            </h3>
            <p className="text-xs text-secondaryText">
              {activeMainTab === 'ADMIN_ONLY'
                ? 'Select or drag & drop confidential PDF files. Only administrators can view or download them.'
                : 'Select or drag & drop multiple manufacturer catalogues simultaneously. All uploaded PDFs will be extracted and made available together.'}
            </p>
          </div>
          {pdfFiles.length > 0 && (
            <span className={`text-xs font-bold px-3 py-1 rounded-xl border ${
              activeMainTab === 'ADMIN_ONLY'
                ? 'bg-purple-50 text-purple-800 border-purple-200'
                : 'bg-blue-50 text-primary border-blue-200'
            }`}>
              {pdfFiles.length} File{pdfFiles.length > 1 ? 's' : ''} Selected
            </span>
          )}
        </div>

        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Document / Catalog Title */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                {activeMainTab === 'ADMIN_ONLY' ? 'Private PDF Title *' : 'Catalog Title (Optional)'}
              </label>
              <input
                type="text"
                placeholder={activeMainTab === 'ADMIN_ONLY' ? 'e.g. Supplier Price List 2026' : 'e.g. TIMKEN India Price List'}
                value={catalogTitle}
                onChange={(e) => setCatalogTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-xs font-medium bg-slate-50 focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>

            {/* Target Brand Assignment */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                <Tag className="w-3.5 h-3.5 text-primary" />
                <span>Assign Make / Brand</span>
              </label>
              <select
                value={uploadBrand}
                onChange={(e) => {
                  const b = e.target.value;
                  setUploadBrand(b);
                  if (b === 'SKF') setUploadDiscount('10');
                  else if (b === 'JK Fenner') setUploadDiscount('25');
                  else if (!uploadDiscount || uploadDiscount === '10' || uploadDiscount === '25') setUploadDiscount('48');
                }}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-xs font-bold bg-slate-50 focus:ring-2 focus:ring-primary focus:outline-none"
              >
                <option value="">Auto-Detect from File</option>
                {FOURTEEN_BRANDS.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            {/* Wholesale Discount (% OFF MRP) - Only in public catalog mode */}
            {activeMainTab === 'PUBLIC' && (
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <Percent className="w-3.5 h-3.5 text-amber-600" />
                    <span>Discount (% OFF) *</span>
                  </span>
                  <span className="text-[10px] text-emerald-700 font-semibold">Subtracted from MRP</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    required
                    value={uploadDiscount}
                    onChange={(e) => setUploadDiscount(e.target.value)}
                    placeholder="e.g. 46"
                    className="w-full px-3.5 py-2.5 pr-8 border border-slate-300 rounded-xl text-xs font-black bg-slate-50 focus:ring-2 focus:ring-primary focus:outline-none text-navy"
                  />
                  <span className="absolute right-3 top-2.5 text-xs font-bold text-slate-400">%</span>
                </div>
              </div>
            )}

            {/* Target Category Assignment */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                {activeMainTab === 'ADMIN_ONLY' ? 'Document Category' : 'Assign Target Category (Optional)'}
              </label>
              <select
                value={selectedUploadCategory}
                onChange={(e) => setSelectedUploadCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-xs font-bold bg-slate-50 focus:ring-2 focus:ring-primary focus:outline-none"
              >
                {activeMainTab === 'ADMIN_ONLY' ? (
                  <>
                    <option value="">Supplier Price Agreement</option>
                    <option value="Purchase Contract">Purchase Contract &amp; Vendor Agreement</option>
                    <option value="GST & Tax">GST &amp; Tax Documents</option>
                    <option value="Internal Rates">Internal Wholesale Rate Sheet</option>
                    <option value="Operations">Internal Operations / Notes</option>
                  </>
                ) : (
                  <>
                    <option value="">Auto-Detect / All Categories</option>
                    {availableCategories.map((cat) => (
                      <option key={cat._id} value={cat._id}>
                        {cat.name}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>

            {/* Admin Only / Private File Field */}
            {activeMainTab === 'PUBLIC' && (
              <div className="md:col-span-2 flex items-start gap-3 p-3.5 bg-purple-50 rounded-2xl border border-purple-200">
                <input
                  type="checkbox"
                  id="uploadIsAdminOnly"
                  checked={uploadIsAdminOnly}
                  onChange={(e) => setUploadIsAdminOnly(e.target.checked)}
                  className="w-4 h-4 mt-0.5 text-purple-600 rounded focus:ring-purple-500 cursor-pointer"
                />
                <label htmlFor="uploadIsAdminOnly" className="text-xs font-bold text-slate-800 cursor-pointer select-none">
                  <span className="font-black text-purple-900 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-purple-700" />
                    <span>Admin Only / Internal Document (Private File)</span>
                  </span>
                  <span className="block text-[11px] text-slate-600 font-medium mt-0.5">
                    Upload for Admin reference only. This document is private and will NEVER be shown to customers on the public Products page.
                  </span>
                </label>
              </div>
            )}
          </div>

          {/* Drag & Drop File Zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-3xl p-8 text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-primary bg-blue-50/70 scale-[1.01]'
                : activeMainTab === 'ADMIN_ONLY'
                ? 'border-purple-300 hover:border-purple-500 bg-purple-50/40 hover:bg-purple-50/70'
                : 'border-slate-300 hover:border-primary/60 bg-slate-50/60 hover:bg-slate-50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="application/pdf,.pdf"
              onChange={handleFilesChange}
              className="hidden"
            />
            <div className="flex flex-col items-center justify-center space-y-3">
              <div className={`w-14 h-14 rounded-2xl bg-white border shadow-xs flex items-center justify-center ${
                activeMainTab === 'ADMIN_ONLY' ? 'border-purple-200 text-purple-700' : 'border-slate-200 text-primary'
              }`}>
                {activeMainTab === 'ADMIN_ONLY' ? <Lock className="w-7 h-7" /> : <UploadCloud className="w-7 h-7" />}
              </div>
              <div>
                <p className="text-sm font-bold text-navy">
                  {activeMainTab === 'ADMIN_ONLY'
                    ? 'Click to browse or Drag & Drop private PDF files here'
                    : 'Click to browse or Drag & Drop multiple PDF files here'}
                </p>
                <p className="text-xs text-secondaryText mt-1">
                  {activeMainTab === 'ADMIN_ONLY'
                    ? 'PDF files up to 35MB'
                    : 'Supports multiple PDF catalogs up to 35MB each (PIX, Fenner, SKF, NBC, Diamond, etc.)'}
                </p>
              </div>
            </div>
          </div>

          {/* Selected Files Preview List */}
          {pdfFiles.length > 0 && (
            <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div className="flex justify-between items-center text-xs font-bold text-slate-700 pb-1 border-b border-slate-200">
                <span>Selected PDF Files ({pdfFiles.length}):</span>
                <button
                  type="button"
                  onClick={() => setPdfFiles([])}
                  className="text-rose-600 hover:underline text-[11px]"
                >
                  Clear All
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1 max-h-56 overflow-y-auto">
                {pdfFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-slate-200 shadow-2xs group"
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                      <div className="truncate">
                        <p className="text-xs font-bold text-darkText truncate" title={file.name}>
                          {file.name}
                        </p>
                        <p className="text-[10px] text-slate-400">{formatFileSize(file.size)}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removePdfFile(idx);
                      }}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Remove file"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {uploading && uploadProgressText && (
            <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold rounded-xl flex items-center gap-2 animate-fadeIn shadow-2xs">
              <Spinner size="sm" />
              <span>{uploadProgressText}</span>
            </div>
          )}

          {uploadError && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 pt-2">
            <p className="text-[11px] text-slate-400">
              * Large PDFs are parsed securely in the browser to ensure instantaneous upload without payload limits.
            </p>
            <Button
              type="submit"
              variant="accent"
              size="md"
              disabled={uploading || pdfFiles.length === 0}
              isLoading={uploading}
              className="font-bold inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              <span>
                {uploading
                  ? (uploadProgressText || `Extracting ${pdfFiles.length} PDF Catalog${pdfFiles.length > 1 ? 's' : ''}...`)
                  : `Extract & Upload ${pdfFiles.length > 0 ? `${pdfFiles.length} PDF${pdfFiles.length > 1 ? 's' : ''}` : 'PDFs'}`}
              </span>
            </Button>
          </div>
        </form>
      </div>

      {/* Extracted Categories & Subcategories Hierarchy View (Only shown in Public Catalogs Mode) */}
      {activeMainTab === 'PUBLIC' && (
        loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 bg-white rounded-3xl border border-slate-200">
          <Spinner size="lg" />
          <p className="text-xs text-slate-500 font-medium">Loading catalog data &amp; images...</p>
        </div>
      ) : activeCatalog?.categories?.length > 0 ? (
        <div className="space-y-6">
          {/* Header & Catalog Source Selector */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
              <div>
                <span className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Live Active Catalog Hierarchy</span>
                </span>
                <h3 className="text-lg font-black text-navy mt-0.5">
                  {activeCatalog.title || 'Official Industrial Master Catalog'}
                </h3>
                <p className="text-xs text-secondaryText">
                  Showing {activeCatalog.totalCategories || activeCatalog.categories.length} Categories •{' '}
                  {activeCatalog.totalProducts} Extracted Products with Verified Images
                </p>
              </div>

              {/* Live Search */}
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search extracted parts..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium focus:outline-none"
                />
              </div>
            </div>

            {/* Catalog Selector Tabs if multiple catalogs exist */}
            {catalogs.length > 1 && (
              <div className="pt-2 border-t border-slate-100 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
                <span className="text-xs font-bold text-slate-500 shrink-0 mr-1">Filter Source:</span>
                <button
                  type="button"
                  onClick={() => handleCatalogFilterChange('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
                    selectedCatalogFilter === 'ALL'
                      ? 'bg-navy text-accent shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  All Catalogs Combined ({totalActiveCatalogsCount} Active)
                </button>
                {catalogs.map((c) => (
                  <button
                    key={c._id}
                    type="button"
                    onClick={() => handleCatalogFilterChange(c._id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                      selectedCatalogFilter === c._id
                        ? 'bg-primary text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <span>{c.title}</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">
                      {c.totalProducts}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Categories Accordion / Display */}
          <div className="space-y-6">
            {activeCatalog.categories.map((cat, cIdx) => (
              <div key={cat._id || cIdx} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-3">
                    {cat.image ? (
                      <img
                        src={cat.image}
                        alt={cat.name}
                        className="w-12 h-12 rounded-2xl object-contain bg-slate-50 border border-slate-200 p-1"
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = FALLBACK_IMAGE;
                        }}
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-2xl bg-lightBlue text-primary flex items-center justify-center font-bold">
                        <Layers className="w-5 h-5" />
                      </div>
                    )}
                    <div>
                      <h4 className="font-black text-base text-navy">{cat.name}</h4>
                      <p className="text-xs text-secondaryText">{cat.description}</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold bg-slate-100 text-slate-700 px-3 py-1 rounded-full">
                    {cat.subcategories?.length || 0} Subcategories
                  </span>
                </div>

                {/* Subcategories List */}
                <div className="space-y-6 pl-2 sm:pl-4">
                  {cat.subcategories?.map((sub, sIdx) => {
                    // Filter products if search is active
                    const matchingProducts = (sub.products || []).filter((p) => {
                      if (!search) return true;
                      const q = search.toLowerCase();
                      return (
                        (p.partNumber && p.partNumber.toLowerCase().includes(q)) ||
                        (p.name && p.name.toLowerCase().includes(q)) ||
                        (p.brand && p.brand.toLowerCase().includes(q)) ||
                        (p.specifications && p.specifications.toLowerCase().includes(q))
                      );
                    });

                    if (search && matchingProducts.length === 0) return null;

                    return (
                      <div key={sub._id || sIdx} className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
                        <div className="flex justify-between items-center">
                          <h5 className="font-bold text-xs text-navy uppercase tracking-wider flex items-center gap-2">
                            {sub.image && (
                              <img
                                src={sub.image}
                                alt={sub.name}
                                className="w-6 h-6 rounded object-contain bg-white border border-slate-200 inline-block"
                                onError={(e) => {
                                  e.target.onerror = null;
                                  e.target.src = FALLBACK_IMAGE;
                                }}
                              />
                            )}
                            <span>{sub.name}</span>
                          </h5>
                          <span className="text-[11px] font-semibold text-secondaryText">
                            {matchingProducts.length} Products
                          </span>
                        </div>

                        {/* Products Table under this Subcategory */}
                        <div className="overflow-x-auto bg-white rounded-xl border border-slate-200 shadow-xs">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[11px] border-b">
                              <tr>
                                <th className="py-2.5 px-3">Image</th>
                                <th className="py-2.5 px-3">Part #</th>
                                <th className="py-2.5 px-3">Product Name</th>
                                <th className="py-2.5 px-3">Brand</th>
                                <th className="py-2.5 px-3">Specs</th>
                                <th className="py-2.5 px-3 text-right">List MRP</th>
                                <th className="py-2.5 px-3 text-center">Discount</th>
                                <th className="py-2.5 px-3 text-right">Wholesale Rate</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-medium">
                              {matchingProducts.slice(0, 15).map((p, pIdx) => (
                                <tr key={p._id || pIdx} className="hover:bg-slate-50">
                                  <td className="py-2 px-3">
                                    <div className="w-8 h-8 rounded bg-slate-50 border border-slate-200 p-0.5 flex items-center justify-center">
                                      <img
                                        src={p.image || sub.image || FALLBACK_IMAGE}
                                        alt={p.name}
                                        className="w-full h-full object-contain"
                                        onError={(e) => {
                                          e.target.onerror = null;
                                          e.target.src = FALLBACK_IMAGE;
                                        }}
                                      />
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 font-mono font-bold text-primary">
                                    {p.partNumber}
                                  </td>
                                  <td className="py-2.5 px-3 font-semibold text-darkText">
                                    {p.name}
                                  </td>
                                  <td className="py-2.5 px-3 font-bold text-navy">
                                    {p.brand}
                                  </td>
                                  <td className="py-2.5 px-3 text-secondaryText text-[11px]">
                                    {p.specifications || 'Standard IS/ISO'}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-bold text-navy font-mono">
                                    {formatCurrency(p.mrp)}
                                  </td>
                                  <td className="py-2.5 px-3 text-center">
                                    <span className="px-2 py-0.5 rounded font-black text-[10px] bg-amber-100 text-amber-900">
                                      {p.discountPercentage}% OFF
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-black text-navy text-sm font-mono">
                                    {formatCurrency(p.wholesalePrice)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {matchingProducts.length > 15 && (
                            <div className="p-2 text-center text-xs text-slate-400 bg-slate-50 border-t">
                              + {matchingProducts.length - 15} more parts in this subcategory (viewable on User Products Page)
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="py-16 text-center text-xs text-secondaryText bg-white rounded-3xl border border-slate-200">
          No PDF catalogs uploaded yet. Upload one or more PDF files above to extract categories and products.
        </div>
      ))}

      {false && catalogs.length > 0 && (
        <div className={`rounded-3xl p-6 border shadow-xs space-y-4 ${
          activeMainTab === 'ADMIN_ONLY' ? 'bg-white border-purple-200' : 'bg-white border-slate-200'
        }`}>
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
            <div>
              <h4 className="font-bold text-sm text-navy uppercase tracking-wider flex items-center gap-2">
                {activeMainTab === 'ADMIN_ONLY' ? (
                  <>
                    <Lock className="w-4 h-4 text-purple-700" />
                    <span>Admin Confidential Vault Documents ({catalogs.filter((c) => c.isAdminOnly).length})</span>
                  </>
                ) : (
                  <>
                    <Files className="w-4 h-4 text-primary" />
                    <span>Uploaded Documents Archive ({catalogs.length})</span>
                  </>
                )}
              </h4>
              <p className="text-xs text-slate-500 font-semibold mt-0.5">
                {activeMainTab === 'ADMIN_ONLY'
                  ? 'Strictly confidential internal files only visible to Administrators in this vault.'
                  : `${totalActiveCatalogsCount} active on live Products page • ${catalogs.filter((c) => c.isAdminOnly).length} private admin files`}
              </p>
            </div>

            {/* Visibility Filter Tabs (Only shown in Public Mode) */}
            {activeMainTab === 'PUBLIC' && (
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200 text-xs font-bold self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setVisibilityFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl transition-smooth cursor-pointer ${
                    visibilityFilter === 'ALL'
                      ? 'bg-white text-navy shadow-xs font-black'
                      : 'text-slate-600 hover:text-navy'
                  }`}
                >
                  All ({catalogs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setVisibilityFilter('PUBLIC')}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-xl transition-smooth cursor-pointer ${
                    visibilityFilter === 'PUBLIC'
                      ? 'bg-white text-primary shadow-xs font-black'
                      : 'text-slate-600 hover:text-navy'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5 text-blue-600" />
                  <span>Public ({catalogs.filter((c) => !c.isAdminOnly).length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVisibilityFilter('ADMIN_ONLY')}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-xl transition-smooth cursor-pointer ${
                    visibilityFilter === 'ADMIN_ONLY'
                      ? 'bg-white text-purple-700 shadow-xs font-black'
                      : 'text-slate-600 hover:text-navy'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5 text-purple-700" />
                  <span>Admin Only ({catalogs.filter((c) => c.isAdminOnly).length})</span>
                </button>
              </div>
            )}
          </div>

          <div className="divide-y border rounded-2xl overflow-hidden">
            {(activeMainTab === 'ADMIN_ONLY' ? catalogs.filter((c) => c.isAdminOnly === true) : filteredCatalogs).length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 bg-slate-50">
                {activeMainTab === 'ADMIN_ONLY'
                  ? 'No private documents in vault yet. Use the upload field above to add internal supplier files, price sheets, or agreements.'
                  : 'No documents found for this visibility filter.'}
              </div>
            ) : (
              (activeMainTab === 'ADMIN_ONLY' ? catalogs.filter((c) => c.isAdminOnly === true) : filteredCatalogs).map((doc) => (
                <div
                  key={doc._id}
                  className={`p-4 flex flex-col sm:flex-row justify-between sm:items-center gap-3 transition-smooth ${
                    doc.isAdminOnly
                      ? 'bg-purple-50/30 hover:bg-purple-50/50'
                      : doc.isActive
                      ? 'bg-white hover:bg-slate-50'
                      : 'bg-slate-50/70 hover:bg-slate-100/70 opacity-80'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-2.5 rounded-xl shrink-0 ${
                        doc.isAdminOnly
                          ? 'bg-purple-100 text-purple-700'
                          : doc.isActive
                          ? 'bg-rose-50 text-rose-600'
                          : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {doc.isAdminOnly ? <Lock className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-xs text-darkText">{doc.title}</p>

                        {/* Admin-Only vs Public Badge */}
                        {doc.isAdminOnly ? (
                          <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 text-[10px] font-black border border-purple-300 flex items-center gap-1 shadow-2xs">
                            <Lock className="w-3 h-3 text-purple-700" />
                            <span>🔒 Admin Only (Confidential / Private)</span>
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 text-[10px] font-black border border-blue-200 flex items-center gap-1">
                            <Globe className="w-3 h-3 text-blue-600" />
                            <span>🌐 Public Catalog</span>
                          </span>
                        )}

                        {/* Live status (Only applies if public) */}
                        {!doc.isAdminOnly && (
                          doc.isActive ? (
                            <span className="px-2 py-0.2 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black border border-emerald-200 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                              <span>Live on Products Page</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.2 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold border border-slate-300">
                              Hidden (Inactive)
                            </span>
                          )
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-900 text-[10px] font-black border border-blue-200">
                          Brand: {doc.brand || 'Auto-Detected'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 text-[10px] font-black border border-amber-200">
                          {doc.discountPercentage ?? 48}% OFF MRP (Deducted from Original Price)
                        </span>
                      </div>
                      <p className="text-[11px] text-secondaryText mt-0.5">
                        {doc.fileName} • {doc.totalCategories || 0} Categories • {doc.totalProducts || 0} Products • {formatFileSize(doc.fileSize)} • {formatDate(doc.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
                    {/* Inline Discount & Brand Edit */}
                    {editingCatalogId === doc._id ? (
                      <div className="flex items-center gap-1.5 p-1.5 bg-amber-50 rounded-xl border border-amber-300 animate-fadeIn shadow-xs">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] font-bold text-slate-600">Discount:</span>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={editingDiscountValue}
                            onChange={(e) => setEditingDiscountValue(e.target.value)}
                            className="w-14 px-1.5 py-1 text-xs font-black border rounded bg-white text-navy focus:outline-none"
                            placeholder="%"
                          />
                          <span className="text-xs font-bold text-slate-500">%</span>
                        </div>
                        <select
                          value={editingBrandValue}
                          onChange={(e) => setEditingBrandValue(e.target.value)}
                          className="px-2 py-1 text-xs font-bold border rounded bg-white text-navy max-w-[110px] focus:outline-none"
                        >
                          <option value="">Auto Brand</option>
                          {FOURTEEN_BRANDS.map((b) => (
                            <option key={b} value={b}>{b}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleSaveCatalogDiscount(doc._id)}
                          disabled={savingDiscount}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-black shadow-xs cursor-pointer flex items-center gap-1"
                          title="Recalculate all products with this discount"
                        >
                          <Save className="w-3 h-3" />
                          <span>{savingDiscount ? 'Saving...' : 'Save'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCatalogId(null)}
                          className="px-2 py-1 text-slate-500 hover:text-slate-800 text-xs font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatalogId(doc._id);
                          setEditingDiscountValue(doc.discountPercentage ?? 48);
                          setEditingBrandValue(doc.brand || '');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-xs font-bold transition-smooth cursor-pointer"
                        title="Set / Edit Wholesale Discount for this catalog"
                      >
                        <Percent className="w-3.5 h-3.5" />
                        <span>Edit Discount ({doc.discountPercentage ?? 48}%)</span>
                      </button>
                    )}

                    {/* Toggle Admin Only vs Public */}
                    <button
                      type="button"
                      onClick={() => handleToggleAdminOnly(doc._id)}
                      disabled={togglingAdminOnlyId === doc._id}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-smooth cursor-pointer ${
                        doc.isAdminOnly
                          ? 'bg-purple-100 text-purple-900 border border-purple-300 hover:bg-purple-200'
                          : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200'
                      }`}
                      title={
                        doc.isAdminOnly
                          ? 'Make Public (Allow customer viewing on live Products Page)'
                          : 'Make Private (Admin Only view, hidden completely from customer catalog)'
                      }
                    >
                      {togglingAdminOnlyId === doc._id ? (
                        <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      ) : doc.isAdminOnly ? (
                        <Lock className="w-3.5 h-3.5 text-purple-700" />
                      ) : (
                        <Globe className="w-3.5 h-3.5 text-slate-500" />
                      )}
                      <span>{doc.isAdminOnly ? 'Admin Only' : 'Make Private'}</span>
                    </button>

                    {/* Toggle Active/Inactive (Only relevant if Public) */}
                    {!doc.isAdminOnly && (
                      <button
                        type="button"
                        onClick={() => handleToggleActive(doc._id, doc.isActive)}
                        disabled={togglingId === doc._id}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-smooth cursor-pointer ${
                          doc.isActive
                            ? 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
                            : 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100'
                        }`}
                        title={doc.isActive ? 'Hide from Products Page' : 'Activate on Products Page'}
                      >
                        <Power className={`w-3.5 h-3.5 ${togglingId === doc._id ? 'animate-spin' : ''}`} />
                        <span>{doc.isActive ? 'Deactivate' : 'Activate'}</span>
                      </button>
                    )}

                  {/* Reprocess */}
                  <button
                    type="button"
                    onClick={() => handleReprocess(doc._id)}
                    disabled={reprocessingId === doc._id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-navy rounded-xl text-xs font-bold transition-smooth cursor-pointer"
                    title="Reprocess and refresh internet product images"
                  >
                    <RotateCw className={`w-3.5 h-3.5 ${reprocessingId === doc._id ? 'animate-spin' : ''}`} />
                    <span>Reprocess</span>
                  </button>

                  {/* View PDF in Modal (Admin View PDF) */}
                  {doc.fileUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewPdfModal({
                          catalogId: doc._id,
                          url: doc.fileUrl,
                          title: doc.title,
                          fileName: doc.fileName,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-primary border border-blue-200 rounded-xl text-xs font-bold transition-smooth cursor-pointer"
                      title="View PDF directly in Admin Panel"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View PDF</span>
                    </button>
                  )}

                  {/* Download PDF */}
                  {doc.fileUrl && (
                    <a
                      href={getCatalogStreamUrl(doc._id, doc.fileUrl)}
                      download={doc.fileName || 'catalog.pdf'}
                      className="p-2 text-slate-500 hover:text-navy hover:bg-slate-100 rounded-xl transition-smooth"
                      title="Download Original PDF"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  )}

                  {/* Delete */}
                  <button
                    type="button"
                    onClick={() => handleDelete(doc._id, doc.title)}
                    className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-smooth cursor-pointer"
                    title="Delete Catalog"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )))}
          </div>
        </div>
      )}

      {/* PDF View Modal for Admin */}
      {previewPdfModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden border border-slate-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-500/20 text-blue-400 rounded-xl">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base text-white">{previewPdfModal.title}</h3>
                  <p className="text-[11px] text-slate-400">{previewPdfModal.fileName || 'Product Catalog PDF'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={getCatalogStreamUrl(previewPdfModal.catalogId, previewPdfModal.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-smooth"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Open in New Tab</span>
                </a>
                <a
                  href={getCatalogStreamUrl(previewPdfModal.catalogId, previewPdfModal.url)}
                  download={previewPdfModal.fileName || 'catalog.pdf'}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-bold transition-smooth"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewPdfModal(null)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-smooth ml-1 cursor-pointer"
                  title="Close PDF Preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body: Embedded PDF iframe */}
            <div className="flex-1 bg-slate-100 p-2 sm:p-4 overflow-hidden">
              <iframe
                src={getCatalogStreamUrl(previewPdfModal.catalogId, previewPdfModal.url)}
                title={previewPdfModal.title}
                className="w-full h-full rounded-2xl border border-slate-300 bg-white shadow-inner"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
