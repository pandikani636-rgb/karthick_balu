import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, ExternalLink, FileText, Save, Trash2, UploadCloud, X } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { getCatalogStreamUrl } from '../../utils/pdfUploadHelper';

export const AdminPdfArchive = ({
  catalogs,
  loading = false,
  activeMainTab,
  visibilityFilter,
  onVisibilityFilterChange,
  onDelete,
  onSaveTitle,
  onSavePricing,
  onToggleAdminOnly,
  onToggleActive,
  onReprocess,
  onAttachPdf,
  attachingPdfId,
  attachingProgress,
  togglingAdminOnlyId,
  togglingId,
  reprocessingId,
  brands,
}) => {
  const [expandedId, setExpandedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [titleValue, setTitleValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingPricingId, setEditingPricingId] = useState(null);
  const [discountValue, setDiscountValue] = useState('');
  const [brandValue, setBrandValue] = useState('');
  const attachTargetIdRef = useRef(null);
  const attachInputRef = useRef(null);

  const triggerAttachPdf = (catalogId) => {
    attachTargetIdRef.current = catalogId;
    if (attachInputRef.current) {
      attachInputRef.current.value = '';
      attachInputRef.current.click();
    }
  };

  const handleAttachInputChange = (event) => {
    const file = event.target.files?.[0];
    const targetId = attachTargetIdRef.current;
    attachTargetIdRef.current = null;
    if (file && targetId && typeof onAttachPdf === 'function') {
      onAttachPdf(targetId, file);
    }
  };

  const visibleCatalogs = useMemo(() => {
    const pdfs = catalogs.filter((catalog) => /\.pdf$/i.test(catalog.fileName || ''));
    if (activeMainTab === 'ADMIN_ONLY') return pdfs.filter((catalog) => catalog.isAdminOnly);
    if (visibilityFilter === 'PUBLIC') return pdfs.filter((catalog) => !catalog.isAdminOnly);
    if (visibilityFilter === 'ADMIN_ONLY') return pdfs.filter((catalog) => catalog.isAdminOnly);
    return pdfs;
  }, [catalogs, activeMainTab, visibilityFilter]);

  const handleSaveTitle = async (catalog) => {
    setSaving(true);
    try {
      const saved = await onSaveTitle(catalog._id, titleValue);
      if (saved) setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  const handleSavePricing = async (catalog) => {
    setSaving(true);
    try {
      const saved = await onSavePricing(catalog._id, discountValue, brandValue);
      if (saved) setEditingPricingId(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <input
        ref={attachInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={handleAttachInputChange}
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-navy">
            <FileText className="h-4 w-4 text-primary" />
            Uploaded PDF files ({visibleCatalogs.length})
          </h3>
          <p className="mt-1 text-xs text-slate-500">Select a row to view its complete extracted contents.</p>
        </div>
        {activeMainTab === 'PUBLIC' && (
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold">
            {[
              ['ALL', `All (${catalogs.length})`],
              ['PUBLIC', `Public (${catalogs.filter((catalog) => !catalog.isAdminOnly).length})`],
              ['ADMIN_ONLY', `Private (${catalogs.filter((catalog) => catalog.isAdminOnly).length})`],
            ].map(([filter, label]) => (
              <button
                key={filter}
                type="button"
                onClick={() => onVisibilityFilterChange(filter)}
                className={`rounded-lg px-3 py-1.5 ${
                  visibilityFilter === filter ? 'bg-white text-primary shadow-xs' : 'text-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="max-h-[70vh] overflow-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[720px] border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-slate-100 text-[11px] uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-3 py-3">PDF ID</th>
              <th className="px-3 py-3">PDF</th>
              <th className="px-3 py-3">Upload date</th>
              <th className="px-3 py-3 text-right">Products</th>
              <th className="px-3 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleCatalogs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                  {loading ? 'Loading uploaded PDFs...' : 'No admin-uploaded PDFs found.'}
                </td>
              </tr>
            ) : (
              visibleCatalogs.map((catalog) => {
                const isExpanded = expandedId === catalog._id;
                const isEditing = editingId === catalog._id;
                const hasPdfBinary = Boolean(catalog.hasPdfFile || catalog.fileUrl || catalog.gridfsFileId);
                const streamUrl = getCatalogStreamUrl(catalog);
                const isAttachingThis = attachingPdfId === catalog._id;
                const toggleExpanded = () => setExpandedId(isExpanded ? null : catalog._id);

                return (
                  <React.Fragment key={catalog._id}>
                    <tr
                      onClick={toggleExpanded}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          toggleExpanded();
                        }
                      }}
                      tabIndex={0}
                      className="cursor-pointer bg-white hover:bg-blue-50/50"
                      aria-expanded={isExpanded}
                    >
                      <td className="max-w-40 px-3 py-3 font-mono text-[10px] text-slate-500" title={catalog._id}>
                        <span className="block truncate">{catalog._id}</span>
                      </td>
                      <td className="px-3 py-3">
                        {isEditing ? (
                          <div className="flex items-center gap-1" onClick={(event) => event.stopPropagation()}>
                            <input
                              value={titleValue}
                              onChange={(event) => setTitleValue(event.target.value)}
                              aria-label="PDF title"
                              className="min-w-0 rounded border border-slate-300 px-2 py-1 font-semibold"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveTitle(catalog)}
                              disabled={saving || !titleValue.trim()}
                              className="rounded bg-emerald-600 p-1.5 text-white disabled:opacity-50"
                              title="Save PDF title"
                            >
                              <Save className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                              title="Cancel"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="block font-bold text-slate-900">{catalog.title}</span>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] text-slate-500">{catalog.fileName}</span>
                              {hasPdfBinary ? (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                                  <CheckCircle2 className="h-2.5 w-2.5" />
                                  PDF Ready
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-300 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                                  <AlertTriangle className="h-2.5 w-2.5" />
                                  PDF Missing
                                </span>
                              )}
                            </div>
                          </>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(catalog.createdAt)}</td>
                      <td className="px-3 py-3 text-right font-bold text-slate-700">{catalog.totalProducts || 0}</td>
                      <td className="px-3 py-3" onClick={(event) => event.stopPropagation()}>
                        <div className="flex justify-end gap-1.5">
                          {typeof onAttachPdf === 'function' && !hasPdfBinary && (
                            <button
                              type="button"
                              onClick={() => triggerAttachPdf(catalog._id)}
                              disabled={isAttachingThis}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                              title="Upload the original PDF file so customers can view and click every element inside it"
                            >
                              <UploadCloud className="h-3.5 w-3.5" />
                              {isAttachingThis ? (attachingProgress || 'Uploading...') : 'Upload PDF'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(catalog._id);
                              setTitleValue(catalog.title || '');
                            }}
                            className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 font-bold text-blue-800 hover:bg-blue-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(catalog._id, catalog.title)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-bold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                          {isExpanded ? (
                            <ChevronUp className="my-auto h-4 w-4 text-slate-400" />
                          ) : (
                            <ChevronDown className="my-auto h-4 w-4 text-slate-400" />
                          )}
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr>
                        <td colSpan={5} className="bg-slate-50 p-4">
                          <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-2">
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3">
                              <div className="space-y-1 text-[11px] text-slate-600">
                                <p><strong>PDF ID:</strong> <span className="font-mono">{catalog._id}</span></p>
                                <p><strong>Uploaded:</strong> {formatDate(catalog.createdAt)}</p>
                                <p><strong>Brand:</strong> {catalog.brand || 'Not specified'}</p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                {typeof onAttachPdf === 'function' && (
                                  <button
                                    type="button"
                                    onClick={() => triggerAttachPdf(catalog._id)}
                                    disabled={isAttachingThis}
                                    className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-60 ${
                                      hasPdfBinary
                                        ? 'border border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100'
                                        : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                                    }`}
                                  >
                                    <UploadCloud className="h-3.5 w-3.5" />
                                    {isAttachingThis
                                      ? (attachingProgress || 'Uploading...')
                                      : (hasPdfBinary ? 'Replace PDF file' : 'Upload PDF file')}
                                  </button>
                                )}
                                {hasPdfBinary && (
                                  <>
                                    <a
                                      href={streamUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-white"
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" />
                                      View original PDF
                                    </a>
                                    <a
                                      href={streamUrl}
                                      download={catalog.fileName || 'catalog.pdf'}
                                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700"
                                    >
                                      Download PDF
                                    </a>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
                              <button
                                type="button"
                                onClick={() => onToggleAdminOnly(catalog._id)}
                                disabled={togglingAdminOnlyId === catalog._id}
                                className="rounded-lg border border-purple-200 bg-purple-50 px-3 py-2 text-xs font-bold text-purple-800 disabled:opacity-50"
                              >
                                {catalog.isAdminOnly ? 'Make public' : 'Make private'}
                              </button>
                              {!catalog.isAdminOnly && (
                                <button
                                  type="button"
                                  onClick={() => onToggleActive(catalog._id, catalog.isActive)}
                                  disabled={togglingId === catalog._id}
                                  className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 disabled:opacity-50"
                                >
                                  {catalog.isActive ? 'Deactivate' : 'Activate'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onReprocess(catalog._id)}
                                disabled={reprocessingId === catalog._id}
                                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-50"
                              >
                                {reprocessingId === catalog._id ? 'Reprocessing...' : 'Reprocess PDF'}
                              </button>
                              {editingPricingId === catalog._id ? (
                                <>
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    value={discountValue}
                                    onChange={(event) => setDiscountValue(event.target.value)}
                                    aria-label="Discount percentage"
                                    className="w-24 rounded-lg border border-slate-300 px-2 py-2 text-xs"
                                  />
                                  <select
                                    value={brandValue}
                                    onChange={(event) => setBrandValue(event.target.value)}
                                    aria-label="PDF brand"
                                    className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                                  >
                                    <option value="">Keep detected brand</option>
                                    {brands.map((brand) => <option key={brand} value={brand}>{brand}</option>)}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => handleSavePricing(catalog)}
                                    disabled={saving}
                                    className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                                  >
                                    Save pricing
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingPricingId(null)}
                                    className="rounded-lg px-2 py-2 text-xs font-semibold text-slate-600"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPricingId(catalog._id);
                                    setDiscountValue(String(catalog.discountPercentage ?? 48));
                                    setBrandValue(catalog.brand || '');
                                  }}
                                  className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900"
                                >
                                  Edit pricing
                                </button>
                              )}
                            </div>

                            {(catalog.categories || []).length === 0 ? (
                              <p className="rounded-xl bg-white p-4 text-xs text-slate-500">
                                No structured product data was extracted from this PDF.
                              </p>
                            ) : (
                              catalog.categories.map((category, categoryIndex) => (
                                <section
                                  key={category._id || `${category.name}-${categoryIndex}`}
                                  className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
                                >
                                  <div>
                                    <h4 className="font-bold text-slate-900">{category.name}</h4>
                                    {category.description && (
                                      <p className="mt-1 text-xs text-slate-600">{category.description}</p>
                                    )}
                                  </div>
                                  {(category.subcategories || []).map((subcategory, subIndex) => (
                                    <div key={subcategory._id || `${subcategory.name}-${subIndex}`} className="space-y-2">
                                      <h5 className="border-b border-slate-100 pb-1 text-xs font-bold text-primary">
                                        {subcategory.name}
                                      </h5>
                                      {(subcategory.products || []).map((product, productIndex) => (
                                        <article
                                          key={product._id || `${product.partNumber}-${productIndex}`}
                                          className="rounded-lg border border-slate-100 bg-slate-50 p-3"
                                        >
                                          <h6 className="font-bold text-slate-900">{product.name}</h6>
                                          <dl className="mt-2 grid gap-x-4 gap-y-1 text-[11px] text-slate-600 sm:grid-cols-2 lg:grid-cols-3">
                                            <div><dt className="inline font-semibold">Part number: </dt><dd className="inline">{product.partNumber || '-'}</dd></div>
                                            <div><dt className="inline font-semibold">Brand: </dt><dd className="inline">{product.brand || '-'}</dd></div>
                                            <div><dt className="inline font-semibold">Section: </dt><dd className="inline">{product.section || '-'}</dd></div>
                                            <div><dt className="inline font-semibold">MRP: </dt><dd className="inline">{formatCurrency(product.mrp || 0)}</dd></div>
                                            <div><dt className="inline font-semibold">Discount: </dt><dd className="inline">{product.discountPercentage || 0}%</dd></div>
                                            <div><dt className="inline font-semibold">Price: </dt><dd className="inline">{formatCurrency(product.wholesalePrice || product.mrp || 0)}</dd></div>
                                            <div><dt className="inline font-semibold">Stock: </dt><dd className="inline">{product.inStock ? 'Available' : 'Unavailable'}</dd></div>
                                            {product.description && <div className="sm:col-span-2 lg:col-span-3"><dt className="inline font-semibold">Description: </dt><dd className="inline">{product.description}</dd></div>}
                                            {product.specifications && <div className="sm:col-span-2 lg:col-span-3"><dt className="inline font-semibold">Specifications: </dt><dd className="inline">{product.specifications}</dd></div>}
                                            {product.image && <div className="sm:col-span-2 lg:col-span-3 break-all"><dt className="inline font-semibold">Image URL: </dt><dd className="inline">{product.image}</dd></div>}
                                          </dl>
                                        </article>
                                      ))}
                                    </div>
                                  ))}
                                </section>
                              ))
                            )}
                            {hasPdfBinary ? (
                              <iframe
                                src={streamUrl}
                                title={catalog.title}
                                className="h-[70vh] w-full rounded-xl border border-slate-200 bg-white"
                              />
                            ) : (
                              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                                <strong>Original PDF binary is not uploaded yet.</strong> Products were extracted earlier,
                                but the PDF file itself was not saved on the server. Click{' '}
                                <strong>Upload PDF file</strong> above to attach <strong>{catalog.fileName}</strong>{' '}
                                without losing any products or discounts.
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
