import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  Image,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import api, { getAssetUrl } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Spinner } from '../../components/common/Spinner';
import { adminService } from '../../services/adminService';
import { contentService } from '../../services/contentService';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import { showConfirmDialog, showErrorAlert, showSuccessAlert, showToast } from '../../utils/alerts';
import { GEAR_BUSINESSES } from '../../data/gearBusinesses';

const fieldClass = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-800 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15';
const labelClass = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600';

const getSubmissionBadge = (status) => {
  switch (status) {
    case 'approved':
    case 'completed':
      return 'bg-emerald-50 text-emerald-800 border-emerald-300';
    case 'quoted':
      return 'bg-purple-50 text-purple-800 border-purple-300';
    case 'reviewed':
      return 'bg-blue-50 text-blue-800 border-blue-300';
    case 'rejected':
      return 'bg-rose-50 text-rose-800 border-rose-300';
    default:
      return 'bg-amber-50 text-amber-800 border-amber-300';
  }
};

const toFormValues = (page) => ({
  heroBadge: page.heroBadge || '',
  heroTitle: page.heroTitle || '',
  heroSubtitle: page.heroSubtitle || '',
  heroImage: page.heroImage || '',
  overviewTitle: page.overviewTitle || '',
  overviewDescription: page.overviewDescription || '',
  highlightsText: (page.highlights || []).join('\n'),
  productCategoriesText: (page.productCategories || []).join('\n'),
  products: (page.products || []).map((product) => ({
    name: product.name || '',
    partNumber: product.partNumber || '',
    category: product.category || '',
    description: product.description || '',
    image: product.image || '',
    price: product.price ?? '',
  })),
  contactPhone: page.contactPhone || '',
  contactEmail: page.contactEmail || '',
  contactAddress: page.contactAddress || '',
  ctaText: page.ctaText || '',
});

export const AdminGearBusinessPage = ({ businessKey }) => {
  const business = GEAR_BUSINESSES[businessKey];
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');

  // User Submissions & Admin Approval State
  const [submissions, setSubmissions] = useState([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(true);
  const [submissionFilter, setSubmissionFilter] = useState('all');
  const [previewItem, setPreviewItem] = useState(null);
  const [approvalModalItem, setApprovalModalItem] = useState(null);
  const [approvalStatus, setApprovalStatus] = useState('approved');
  const [approvalQuote, setApprovalQuote] = useState('');
  const [approvalNotes, setApprovalNotes] = useState('');
  const [approvalPublic, setApprovalPublic] = useState(false);
  const [processingId, setProcessingId] = useState('');

  const loadPage = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await contentService.getGearBusinessPage(businessKey);
      if (!response.success || !response.data) {
        throw new Error('Business page details could not be loaded.');
      }
      setForm(toFormValues(response.data));
    } catch (error) {
      setLoadError(error.message || 'Unable to load this business page.');
      showErrorAlert('Unable to Load Business Page', error.message);
    } finally {
      setLoading(false);
    }
  };

  const loadSubmissions = async () => {
    setSubmissionsLoading(true);
    try {
      const res = await api.get('/user-uploads/admin', {
        params: {
          businessKey,
          includeAllEnquiries: 'true',
          limit: 100,
        },
      });
      if (res.data?.success) {
        setSubmissions(res.data.data || []);
      }
    } catch (error) {
      console.error('[Gear Submissions Fetch Error]', error);
    } finally {
      setSubmissionsLoading(false);
    }
  };

  useEffect(() => {
    loadPage();
    loadSubmissions();
  }, [businessKey]);

  const handleQuickApprove = async (item) => {
    setProcessingId(item._id);
    try {
      if (item.isEnquiryRecord && item.quotationId) {
        await api.patch(`/enquiries/${item.quotationId}/approve`, {
          approvedPrice: item.quotedAmount || 0,
          adminNotes: item.adminNotes || `Approved from ${business.name} Admin desk.`,
        });
      } else {
        await api.patch(`/user-uploads/admin/${item._id}`, {
          status: 'approved',
          isPublic: item.imageUrl ? true : Boolean(item.isPublic),
        });
      }
      showSuccessAlert('Approved!', `${item.customerName}'s ${business.name} submission has been approved.`);
      await loadSubmissions();
    } catch (error) {
      showErrorAlert('Approval Failed', error.response?.data?.message || error.message);
    } finally {
      setProcessingId('');
    }
  };

  const handleQuickReject = async (item) => {
    const confirmed = await showConfirmDialog(
      'Reject Submission?',
      `Reject ${item.customerName}'s ${business.name} request?`
    );
    if (!confirmed) return;

    setProcessingId(item._id);
    try {
      if (item.isEnquiryRecord && item.quotationId) {
        await api.patch(`/enquiries/${item.quotationId}/reject`, {
          reason: `Rejected from ${business.name} Admin desk.`,
        });
      } else {
        await api.patch(`/user-uploads/admin/${item._id}`, {
          status: 'rejected',
          isPublic: false,
        });
      }
      showToast('Submission rejected');
      await loadSubmissions();
    } catch (error) {
      showErrorAlert('Rejection Failed', error.response?.data?.message || error.message);
    } finally {
      setProcessingId('');
    }
  };

  const handleDeleteSubmission = async (item) => {
    const confirmed = await showConfirmDialog(
      'Delete Submission?',
      `Permanently remove ${item.customerName}'s ${business.name} entry?`
    );
    if (!confirmed) return;

    setProcessingId(item._id);
    try {
      if (item.isEnquiryRecord && item.quotationId) {
        await api.delete(`/enquiries/${item.quotationId}`);
      } else {
        await api.delete(`/user-uploads/admin/${item._id}`);
      }
      showToast('Submission deleted');
      await loadSubmissions();
    } catch (error) {
      showErrorAlert('Delete Failed', error.response?.data?.message || error.message);
    } finally {
      setProcessingId('');
    }
  };

  const openApprovalModal = (item) => {
    setApprovalModalItem(item);
    setApprovalStatus(item.status === 'pending' ? 'approved' : item.status || 'approved');
    setApprovalQuote(String(item.quotedAmount || ''));
    setApprovalNotes(item.adminNotes || '');
    setApprovalPublic(Boolean(item.isPublic));
  };

  const handleSaveApprovalModal = async (event) => {
    event.preventDefault();
    if (!approvalModalItem) return;
    setProcessingId(approvalModalItem._id);
    try {
      if (approvalModalItem.isEnquiryRecord && approvalModalItem.quotationId) {
        if (approvalStatus === 'rejected') {
          await api.patch(`/enquiries/${approvalModalItem.quotationId}/reject`, {
            reason: approvalNotes || 'Rejected by Admin',
            adminNotes: approvalNotes,
          });
        } else if (approvalStatus === 'approved') {
          await api.patch(`/enquiries/${approvalModalItem.quotationId}/approve`, {
            approvedPrice: Number(approvalQuote) || 0,
            adminNotes: approvalNotes,
          });
        } else {
          await api.patch(`/enquiries/${approvalModalItem.quotationId}/status`, {
            status: approvalStatus === 'pending' ? 'new' : approvalStatus,
            internalNotes: approvalNotes,
          });
        }
      } else {
        await api.patch(`/user-uploads/admin/${approvalModalItem._id}`, {
          status: approvalStatus,
          quotedAmount: Number(approvalQuote) || 0,
          adminNotes: approvalNotes,
          isPublic: approvalModalItem.imageUrl ? approvalPublic : false,
        });
      }
      showSuccessAlert('Saved!', `${business.name} submission updated (${approvalStatus}).`);
      setApprovalModalItem(null);
      await loadSubmissions();
    } catch (error) {
      showErrorAlert('Update Failed', error.response?.data?.message || error.message);
    } finally {
      setProcessingId('');
    }
  };

  const pendingCount = submissions.filter((s) => s.status === 'pending' || s.status === 'new').length;
  const approvedCount = submissions.filter((s) => ['approved', 'quoted', 'reviewed', 'completed'].includes(s.status)).length;
  const filteredSubmissions = submissions.filter((s) => {
    if (submissionFilter === 'pending') return s.status === 'pending' || s.status === 'new';
    if (submissionFilter === 'approved') return ['approved', 'quoted', 'reviewed', 'completed'].includes(s.status);
    if (submissionFilter === 'rejected') return s.status === 'rejected';
    return true;
  });

  const updateProduct = (index, field, value) => {
    setForm((current) => ({
      ...current,
      products: current.products.map((product, productIndex) =>
        productIndex === index ? { ...product, [field]: value } : product
      ),
    }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const products = form.products
        .filter((product) => product.name.trim())
        .map((product) => ({ ...product, price: Number(product.price) || 0 }));
      const payload = {
        ...form,
        highlights: form.highlightsText.split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
        productCategories: form.productCategoriesText.split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
        products,
      };
      delete payload.highlightsText;
      delete payload.productCategoriesText;

      await adminService.updateGearBusinessPage(businessKey, payload);
      showSuccessAlert(`${business.name} Page Saved`, 'The content and products have been saved to this business page only.');
      await loadPage();
    } catch (error) {
      showErrorAlert('Unable to Save Business Page', error.message);
    } finally {
      setSaving(false);
    }
  };

  if (!business) {
    return <div className="rounded-2xl bg-white p-8 text-center font-bold text-slate-600">Business page not found.</div>;
  }

  if (loading) {
    return <div className="flex min-h-[50vh] items-center justify-center"><Spinner size="lg" /></div>;
  }

  if (loadError || !form) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
        <p className="font-bold text-rose-700">{loadError || 'Business page details are unavailable.'}</p>
        <Button type="button" className="mt-4" onClick={loadPage}>Retry</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-primary">
            <Image className="h-5 w-5" />
            <span className="text-xs font-black uppercase tracking-widest">Dedicated business page</span>
          </div>
          <h1 className="mt-2 text-2xl font-black text-slate-900">Manage {business.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Review &amp; approve user {business.name} submissions, and manage page content &amp; products.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {pendingCount > 0 && (
            <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-black text-amber-800">
              {pendingCount} Pending Approval
            </span>
          )}
          <a
            href={`/brands/${businessKey}`}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-bold text-primary hover:underline"
          >
            Preview public page
          </a>
        </div>
      </header>

      {/* User Submissions & Admin Approval Section */}
      <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-primary">
              <ShieldCheck className="h-5 w-5" />
              <span className="text-xs font-black uppercase tracking-widest">User Side Submissions</span>
            </div>
            <h2 className="mt-1 text-lg font-black text-slate-900">
              {business.name} Customer Requests &amp; Approvals ({submissions.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Entries submitted by users on the {business.name} page appear here for Admin approval.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: `All (${submissions.length})` },
              { id: 'pending', label: `Pending (${pendingCount})` },
              { id: 'approved', label: `Approved (${approvedCount})` },
              { id: 'rejected', label: 'Rejected' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubmissionFilter(tab.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  submissionFilter === tab.id
                    ? 'bg-navy text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
            <button
              type="button"
              onClick={loadSubmissions}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
              title="Refresh submissions"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {submissionsLoading ? (
          <div className="flex justify-center py-12">
            <Spinner size="md" />
          </div>
        ) : filteredSubmissions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-xs font-semibold text-slate-500">
            No {submissionFilter === 'all' ? '' : `${submissionFilter} `}user submissions found for {business.name} yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredSubmissions.map((item) => {
              const isPending = item.status === 'pending' || item.status === 'new';
              const isApproved = ['approved', 'quoted', 'reviewed', 'completed'].includes(item.status);
              const isBusy = processingId === item._id;

              return (
                <div
                  key={item._id}
                  className="flex flex-col justify-between space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 shadow-2xs"
                >
                  <div className="space-y-2.5">
                    {item.imageUrl && (
                      <div
                        onClick={() => setPreviewItem(item)}
                        className="group relative flex h-40 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-900"
                      >
                        <img
                          src={getAssetUrl(item.imageUrl)}
                          alt={item.customerName}
                          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/40 text-xs font-bold text-white opacity-0 transition-opacity group-hover:opacity-100">
                          <Eye className="h-4 w-4" />
                          <span>Enlarge</span>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-black text-navy">{item.customerName}</h3>
                        {item.companyName && (
                          <p className="truncate text-xs font-semibold text-slate-600">{item.companyName}</p>
                        )}
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase ${getSubmissionBadge(
                          item.status
                        )}`}
                      >
                        {item.status}
                      </span>
                    </div>

                    <div className="space-y-1 rounded-xl border border-slate-200 bg-white p-2.5 text-xs">
                      <p className="font-bold text-slate-800">
                        Part / Spec: <span className="font-mono text-primary">{item.partNumber || 'N/A'}</span>
                      </p>
                      <p className="text-slate-600">
                        Quantity: <strong>{item.quantity || 1}</strong>
                        {item.quotationNumber ? ` · Ref: ${item.quotationNumber}` : ''}
                      </p>
                      {item.gstNumber && <p className="font-mono text-[11px] text-slate-600">GST: {item.gstNumber}</p>}
                    </div>

                    <div className="space-y-1 text-[11px] text-slate-600">
                      {item.customerPhone && (
                        <p className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 text-primary" /> {item.customerPhone}
                        </p>
                      )}
                      {item.customerEmail && (
                        <p className="flex items-center gap-1.5 break-all">
                          <Mail className="h-3.5 w-3.5 text-primary" /> {item.customerEmail}
                        </p>
                      )}
                      {item.city && (
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-rose-500" /> {item.city}
                        </p>
                      )}
                      <p className="flex items-center gap-1.5 text-[10px] text-slate-400">
                        <Clock className="h-3 w-3" /> {formatDateTime(item.createdAt)}
                      </p>
                    </div>

                    {item.partNotes && (
                      <p className="line-clamp-2 rounded-xl border border-slate-200 bg-white p-2 text-[11px] text-slate-700">
                        "{item.partNotes}"
                      </p>
                    )}

                    {item.quotedAmount > 0 && (
                      <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800">
                        <span>Approved / Quoted:</span>
                        <span className="font-mono font-black">{formatCurrency(item.quotedAmount)}</span>
                      </div>
                    )}

                    {item.isPublic && (
                      <p className="text-[10px] font-black uppercase tracking-wide text-emerald-700">
                        ✓ Published on public {business.name} page
                      </p>
                    )}
                  </div>

                  {/* Admin Approval Actions */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                    {!isApproved && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleQuickApprove(item)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-black text-white shadow-xs transition-all hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{isBusy ? 'Saving...' : 'Approve'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openApprovalModal(item)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition-all hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                    >
                      <span>{isPending ? 'Quote & Approve' : 'Update Approval'}</span>
                    </button>

                    {item.status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleQuickReject(item)}
                        title="Reject Submission"
                        className="rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-600 transition-all hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteSubmission(item)}
                      title="Delete Submission"
                      className="rounded-xl border border-slate-200 bg-white p-2 text-rose-600 transition-all hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <form onSubmit={handleSave} className="space-y-6">
        <section className="grid gap-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-2">
          <div className="md:col-span-2">
            <h2 className="text-lg font-black text-slate-900">Hero and overview</h2>
            <p className="mt-1 text-xs text-slate-500">The banner, title, and overview shown on the public {business.name} page.</p>
          </div>
          <label>
            <span className={labelClass}>Hero badge</span>
            <input className={fieldClass} value={form.heroBadge} onChange={(event) => setForm({ ...form, heroBadge: event.target.value })} />
          </label>
          <label>
            <span className={labelClass}>Hero image URL</span>
            <input className={fieldClass} value={form.heroImage} onChange={(event) => setForm({ ...form, heroImage: event.target.value })} placeholder="/bannerImages/..." />
          </label>
          <label className="md:col-span-2">
            <span className={labelClass}>Hero title *</span>
            <input required className={fieldClass} value={form.heroTitle} onChange={(event) => setForm({ ...form, heroTitle: event.target.value })} />
          </label>
          <label className="md:col-span-2">
            <span className={labelClass}>Hero description *</span>
            <textarea required rows={3} className={fieldClass} value={form.heroSubtitle} onChange={(event) => setForm({ ...form, heroSubtitle: event.target.value })} />
          </label>
          <label>
            <span className={labelClass}>Overview heading</span>
            <input className={fieldClass} value={form.overviewTitle} onChange={(event) => setForm({ ...form, overviewTitle: event.target.value })} />
          </label>
          <label>
            <span className={labelClass}>Quote button label</span>
            <input className={fieldClass} value={form.ctaText} onChange={(event) => setForm({ ...form, ctaText: event.target.value })} />
          </label>
          <label className="md:col-span-2">
            <span className={labelClass}>Overview details</span>
            <textarea rows={4} className={fieldClass} value={form.overviewDescription} onChange={(event) => setForm({ ...form, overviewDescription: event.target.value })} />
          </label>
          <label>
            <span className={labelClass}>Product categories (one per line)</span>
            <textarea rows={5} className={fieldClass} value={form.productCategoriesText} onChange={(event) => setForm({ ...form, productCategoriesText: event.target.value })} />
          </label>
          <label>
            <span className={labelClass}>Highlights (one per line)</span>
            <textarea rows={5} className={fieldClass} value={form.highlightsText} onChange={(event) => setForm({ ...form, highlightsText: event.target.value })} />
          </label>
        </section>

        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">{business.name} products</h2>
              <p className="mt-1 text-xs text-slate-500">These product cards are stored only under this business page.</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setForm({ ...form, products: [...form.products, { name: '', partNumber: '', category: '', description: '', image: '', price: '' }] })}
            >
              <Plus className="mr-1 h-4 w-4" /> Add product
            </Button>
          </div>

          {form.products.length === 0 && (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No dedicated products added yet.</p>
          )}

          {form.products.map((product, index) => (
            <div key={`${businessKey}-product-${index}`} className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-2">
              <div className="flex items-center justify-between md:col-span-2">
                <h3 className="text-sm font-black text-slate-800">Product {index + 1}</h3>
                <button
                  type="button"
                  aria-label={`Remove product ${index + 1}`}
                  onClick={() => setForm({ ...form, products: form.products.filter((_, productIndex) => productIndex !== index) })}
                  className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <label>
                <span className={labelClass}>Product name *</span>
                <input required className={fieldClass} value={product.name} onChange={(event) => updateProduct(index, 'name', event.target.value)} />
              </label>
              <label>
                <span className={labelClass}>Part number</span>
                <input className={fieldClass} value={product.partNumber} onChange={(event) => updateProduct(index, 'partNumber', event.target.value)} />
              </label>
              <label>
                <span className={labelClass}>Category</span>
                <input className={fieldClass} value={product.category} onChange={(event) => updateProduct(index, 'category', event.target.value)} />
              </label>
              <label>
                <span className={labelClass}>Price (optional)</span>
                <input type="number" min="0" step="0.01" className={fieldClass} value={product.price} onChange={(event) => updateProduct(index, 'price', event.target.value)} />
              </label>
              <label className="md:col-span-2">
                <span className={labelClass}>Image URL</span>
                <input className={fieldClass} value={product.image} onChange={(event) => updateProduct(index, 'image', event.target.value)} placeholder="/brands/ or https://..." />
              </label>
              <label className="md:col-span-2">
                <span className={labelClass}>Product details</span>
                <textarea rows={2} className={fieldClass} value={product.description} onChange={(event) => updateProduct(index, 'description', event.target.value)} />
              </label>
            </div>
          ))}
        </section>

        <section className="grid gap-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-3">
          <div className="md:col-span-3">
            <h2 className="text-lg font-black text-slate-900">Contact details</h2>
          </div>
          <label>
            <span className={labelClass}>Phone</span>
            <input type="tel" className={fieldClass} value={form.contactPhone} onChange={(event) => setForm({ ...form, contactPhone: event.target.value })} />
          </label>
          <label>
            <span className={labelClass}>Email</span>
            <input type="email" className={fieldClass} value={form.contactEmail} onChange={(event) => setForm({ ...form, contactEmail: event.target.value })} />
          </label>
          <label>
            <span className={labelClass}>Address</span>
            <input className={fieldClass} value={form.contactAddress} onChange={(event) => setForm({ ...form, contactAddress: event.target.value })} />
          </label>
        </section>

        <div className="flex justify-end">
          <Button type="submit" variant="accent" isLoading={saving}>
            <Save className="mr-2 h-4 w-4" /> Save {business.name} Page
          </Button>
        </div>
      </form>

      {/* Enlarged Image Modal */}
      <Modal
        isOpen={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={`${business.name} Submission: ${previewItem?.customerName || ''}`}
        maxWidth="max-w-3xl"
      >
        {previewItem && (
          <div className="space-y-4">
            <div className="flex max-h-[65vh] items-center justify-center overflow-hidden rounded-2xl bg-slate-950 p-2">
              <img
                src={getAssetUrl(previewItem.imageUrl)}
                alt={previewItem.customerName}
                className="max-h-[65vh] w-auto rounded-xl object-contain"
              />
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <p className="font-bold text-navy">{previewItem.customerName} · {previewItem.partNumber || 'Part Specification'}</p>
              {previewItem.partNotes && <p className="mt-1">{previewItem.partNotes}</p>}
            </div>
          </div>
        )}
      </Modal>

      {/* Approval / Quote Modal */}
      <Modal
        isOpen={Boolean(approvalModalItem)}
        onClose={() => setApprovalModalItem(null)}
        title={`Admin Approval — ${business.name}`}
        maxWidth="max-w-md"
      >
        {approvalModalItem && (
          <form onSubmit={handleSaveApprovalModal} className="space-y-4 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
              <p className="font-black text-navy">{approvalModalItem.customerName}</p>
              <p className="text-slate-600">Part: {approvalModalItem.partNumber || 'N/A'} · Qty: {approvalModalItem.quantity || 1}</p>
              {approvalModalItem.customerPhone && <p className="text-slate-600">Phone: {approvalModalItem.customerPhone}</p>}
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-slate-700">Approval Status</label>
              <select
                value={approvalStatus}
                onChange={(e) => setApprovalStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-darkText"
              >
                <option value="approved">Approved</option>
                <option value="pending">Pending Review</option>
                <option value="quoted">Quoted to Customer</option>
                <option value="reviewed">Reviewed &amp; Identified</option>
                <option value="completed">Completed / Ordered</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-slate-700">Quoted / Approved Rate (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={approvalQuote}
                onChange={(e) => setApprovalQuote(e.target.value)}
                placeholder="e.g. 2450"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-slate-700">Admin Notes</label>
              <textarea
                rows={3}
                value={approvalNotes}
                onChange={(e) => setApprovalNotes(e.target.value)}
                placeholder="Approval remarks, availability, or dispatch notes..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>

            {approvalModalItem.imageUrl && !approvalModalItem.isEnquiryRecord && (
              <label className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={approvalPublic}
                  onChange={(e) => setApprovalPublic(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <span className="block font-bold text-slate-800">Show approved photo on public {business.name} page</span>
                  <span className="mt-0.5 block text-[11px] text-slate-600">
                    Only the photo is visible publicly; customer contact details remain private.
                  </span>
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setApprovalModalItem(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" size="sm" isLoading={processingId === approvalModalItem._id}>
                Save Approval
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default AdminGearBusinessPage;
