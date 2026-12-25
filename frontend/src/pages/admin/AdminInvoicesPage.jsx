import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Receipt,
  Search,
  FileText,
  CheckCircle2,
  Clock,
  Eye,
  Mail,
  Plus,
  RefreshCw,
  Printer,
  Download,
  Building2,
  User,
  Phone,
  FileCheck,
  X,
  Filter,
  Trash2,
  FileSpreadsheet,
  Edit,
} from 'lucide-react';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Spinner } from '../../components/common/Spinner';
import { Pagination } from '../../components/common/Pagination';
import { ProductsTableDropdown } from '../../components/common/ProductsTableDropdown';
import { BalumuniInvoice } from '../../components/common/BalumuniInvoice';
import { QuotationExcelViewer } from '../../components/common/QuotationExcelViewer';
import { EditQuotationModal } from '../../components/common/EditQuotationModal';
import { formatCurrency, formatInvoiceCurrency, formatDate, formatDateTime, roundInvoiceAmount } from '../../utils/formatters';
import { showSuccessAlert, showErrorAlert, showConfirmDialog, showToast } from '../../utils/alerts';

const createManualInvoiceForm = () => ({
  name: '',
  email: '',
  phone: '',
  companyName: '',
  gstin: '',
  deliveryLocation: '',
  deliveryCharge: '0',
  taxRate: '18',
  paymentTerms: '7 DAYS CREDIT',
  deliveryTerms: 'SELF TO SRIVIL',
  notes: '',
  items: [{ description: '', hsn: '8482', quantity: '1', rate: '' }],
});

export const AdminInvoicesPage = () => {
  const [quotations, setQuotations] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [invoiceFilter, setInvoiceFilter] = useState(''); // '' | 'generated' | 'pending'
  const [customerTypeFilter, setCustomerTypeFilter] = useState(''); // '' | 'new' | 'existing'
  const [page, setPage] = useState(1);

  // Invoice / Quotation Document Modal State
  const [viewingQuotation, setViewingQuotation] = useState(null);
  const [viewMode, setViewMode] = useState('invoice'); // 'invoice' | 'quotation'
  const [editingQuotation, setEditingQuotation] = useState(null);
  const [generatingId, setGeneratingId] = useState(null);
  const [isManualInvoiceOpen, setIsManualInvoiceOpen] = useState(false);
  const [manualInvoiceForm, setManualInvoiceForm] = useState(createManualInvoiceForm);
  const [isSavingManualInvoice, setIsSavingManualInvoice] = useState(false);

  // Fetch Quotations & Invoices (10 per page)
  const fetchInvoices = async (targetPage = page) => {
    setLoading(true);
    try {
      const params = {
        type: 'rfq',
        layer: 'invoice',
        page: targetPage,
        limit: 10,
        search: search.trim() || undefined,
      };

      if (invoiceFilter === 'generated') {
        params.invoiceGenerated = 'true';
      } else if (invoiceFilter === 'pending') {
        params.invoiceGenerated = 'false';
      }

      if (customerTypeFilter) {
        params.customerType = customerTypeFilter;
      }

      const res = await api.get('/enquiries', { params });
      if (res.data?.success) {
        setQuotations(res.data.data || []);
        setPagination(res.data.pagination || { page: 1, pages: 1, total: 0 });
      }
    } catch (err) {
      console.error('[Admin Invoices Fetch Error]', err);
      showErrorAlert('Load Failed', err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, [page, invoiceFilter, customerTypeFilter]);

  useEffect(() => {
    if (viewingQuotation) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [viewingQuotation]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchInvoices();
  };

  // Generate Invoice handler for customer quotation
  const handleGenerateInvoice = async (quotationId) => {
    setGeneratingId(quotationId);
    try {
      showToast('Generating official GST tax invoice...');
      const res = await api.post(`/enquiries/${quotationId}/generate-invoice`);
      if (res.data?.success) {
        showSuccessAlert(
          'Tax Invoice Generated!',
          `Invoice ${res.data.data?.invoiceNumber || ''} created successfully.`
        );
        setViewingQuotation(res.data.data);
        setViewMode('invoice');
        fetchInvoices();
      }
    } catch (err) {
      showErrorAlert('Invoice Generation Failed', err.response?.data?.message || err.message);
    } finally {
      setGeneratingId(null);
    }
  };

  const handleManualInvoiceSubmit = async (event) => {
    event.preventDefault();
    setIsSavingManualInvoice(true);
    try {
      const payload = {
        ...manualInvoiceForm,
        deliveryCharge: Number(manualInvoiceForm.deliveryCharge),
        taxRate: Number(manualInvoiceForm.taxRate),
        items: manualInvoiceForm.items.map((item) => ({
          description: item.description.trim(),
          hsn: item.hsn.trim() || '8482',
          quantity: Number(item.quantity),
          rate: Number(item.rate),
        })),
      };
      const res = await api.post('/enquiries/admin-invoice', payload);
      if (res.data?.success) {
        const invoice = res.data.data;
        setIsManualInvoiceOpen(false);
        setManualInvoiceForm(createManualInvoiceForm());
        setViewingQuotation(invoice);
        setViewMode('invoice');
        setPage(1);
        await fetchInvoices(1);
        showSuccessAlert('Manual Invoice Created', `Invoice ${invoice.invoiceNumber} was generated successfully.`);
      }
    } catch (err) {
      showErrorAlert('Invoice Creation Failed', err.response?.data?.message || err.message);
    } finally {
      setIsSavingManualInvoice(false);
    }
  };

  const updateManualInvoiceItem = (index, field, value) => {
    setManualInvoiceForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  const handleAddManualInvoiceItem = () => {
    setManualInvoiceForm((current) => ({
      ...current,
      items: [...current.items, { description: '', hsn: '8482', quantity: '1', rate: '' }],
    }));
  };

  const handleRemoveManualInvoiceItem = (index) => {
    setManualInvoiceForm((current) => ({
      ...current,
      items: current.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  // Send Email handler
  const handleSendEmail = async (quotation, forcedMode = null) => {
    const targetEmail = quotation.email || prompt('Enter recipient email address:');
    if (!targetEmail) return;

    const isInvoiceDoc = forcedMode
      ? forcedMode === 'invoice'
      : Boolean(quotation.invoiceGenerated);

    try {
      showToast(`Dispatching ${isInvoiceDoc ? 'tax invoice' : 'quotation'} PDF via email...`);
      const res = await api.post(`/enquiries/${quotation._id}/send-email`, {
        recipientEmail: targetEmail,
        isInvoice: isInvoiceDoc,
      });
      if (res.data?.success) {
        showSuccessAlert(
          isInvoiceDoc ? 'Invoice Emailed!' : 'Quotation Emailed!',
          `${isInvoiceDoc ? 'Invoice' : 'Quotation'} document dispatched to ${targetEmail} from balumuniandassociates@gmail.com.`
        );
      }
    } catch (err) {
      showErrorAlert('Email Dispatch Failed', err.response?.data?.message || err.message);
    }
  };

  // Open Document Modal
  const handleOpenDocModal = (q, mode = 'invoice') => {
    setViewingQuotation(q);
    setViewMode(mode);
  };

  const handleDeleteInvoiceQuotation = async (q) => {
    const confirmed = await showConfirmDialog(
      'Delete Invoice Only?',
      `Remove invoice ${q.invoiceNumber || ''} (${q.companyName || q.name || 'Customer'})? The linked Enquiry and Quotation will remain unchanged.`
    );
    if (!confirmed) return;

    try {
      const res = await api.delete(`/enquiries/${q._id}/invoice`);
      if (res.data?.success) {
        showToast('Invoice deleted independently');
        if (viewingQuotation?._id === q._id) {
          setViewingQuotation(null);
        }
        fetchInvoices();
      }
    } catch (err) {
      showErrorAlert('Delete Failed', err.response?.data?.message || err.message);
    }
  };

  // Format Quotation Number consistently
  const formatQuotationNumber = (q) => {
    if (!q) return 'QUO-001-12-2026';
    if (q.quotationNumber && String(q.quotationNumber).trim()) {
      return String(q.quotationNumber).trim();
    }
    if (q.invoiceGenerated && !q.quotationNumber) return 'Manual Invoice';
    const seq = q.monthlySequence || 1;
    const d = q.createdAt ? new Date(q.createdAt) : new Date();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = String(d.getFullYear());
    return `QUO-${String(seq).padStart(3, '0')}-${month}-${year}`;
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Heading */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-primary/10 text-primary rounded-xl">
              <Receipt className="w-6 h-6" />
            </span>
            <h1 className="text-xl md:text-2xl font-black text-navy uppercase tracking-tight">
              Invoice
            </h1>
          </div>
          <p className="text-xs text-secondaryText mt-1">
            Generate and manage official GST tax invoices for all customer quotation requests.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsManualInvoiceOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-black text-white shadow-xs transition-colors hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            <span>Manual Invoice</span>
          </button>
          <button
            type="button"
            onClick={fetchInvoices}
            className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition-all cursor-pointer"
            title="Refresh Invoices"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search Invoice #, Quotation #, customer, company..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <Button variant="secondary" size="sm" type="submit">
            Search
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={customerTypeFilter}
            onChange={(e) => {
              setCustomerTypeFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-navy focus:outline-none"
          >
            <option value="">ALL CUSTOMER TYPES</option>
            <option value="new">NEW CUSTOMER</option>
            <option value="existing">EXISTING CUSTOMER</option>
          </select>

          <select
            value={invoiceFilter}
            onChange={(e) => {
              setInvoiceFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 focus:outline-none"
          >
            <option value="">ALL INVOICE STATUSES</option>
            <option value="generated">INVOICE READY (GENERATED)</option>
            <option value="pending">AWAITING INVOICE CREATION</option>
          </select>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 flex justify-center">
            <Spinner size="lg" />
          </div>
        ) : quotations.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-navy font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3.5 px-4 whitespace-nowrap min-w-[170px]">INVOICE STATUS / NO</th>
                    <th className="py-3.5 px-4 whitespace-nowrap min-w-[140px]">QUOTATION REF</th>
                    <th className="py-3.5 px-4 min-w-[200px]">CUSTOMER / COMPANY</th>
                    <th className="py-3.5 px-4 whitespace-nowrap min-w-[210px]">PRODUCTS &amp; ITEMS</th>
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">INVOICE TOTAL</th>
                    <th className="py-3.5 px-4 text-center whitespace-nowrap">DATE</th>
                    <th className="py-3.5 px-4 text-left whitespace-nowrap min-w-[250px]">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {quotations.map((q) => {
                    const totalAmt = q.totalAmount || q.approvedPrice || q.targetPrice || 0;
                    const isGenerated = Boolean(q.invoiceGenerated);

                    return (
                      <tr key={q._id} className="hover:bg-slate-50/70 transition-colors">
                        {/* Invoice Status / No */}
                        <td className="py-3.5 px-4">
                          {isGenerated ? (
                            <div>
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-900 border border-emerald-300 font-mono font-black text-xs shadow-2xs">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>{q.invoiceNumber || 'INV-READY'}</span>
                              </span>
                              {q.invoiceDate && (
                                <span className="text-[10px] text-slate-500 font-medium block mt-1">
                                  Issued: {formatDate(q.invoiceDate)}
                                </span>
                              )}
                            </div>
                          ) : (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[11px]">
                                <Clock className="w-3 h-3 text-amber-600 shrink-0" />
                                <span>Pending Invoice</span>
                              </span>
                            </div>
                          )}
                        </td>

                        {/* Quotation Ref */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleOpenDocModal(q, 'quotation')}
                            className="font-mono font-bold text-navy hover:text-primary hover:underline text-xs flex items-center gap-1 cursor-pointer"
                            title="Click to view quotation"
                          >
                            <FileText className="w-3.5 h-3.5 text-slate-400" />
                            <span>{formatQuotationNumber(q)}</span>
                          </button>
                          <span className="text-[10px] text-slate-400 block font-medium">
                            Enq: {q.enquiryNumber || 'Direct'}
                          </span>
                        </td>

                        {/* Customer / Company (Company Name prominently on top, Customer Name below) */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-black text-navy text-sm leading-tight">
                              {q.companyName || q.name || 'Anonymous User'}
                            </span>
                            <span
                              className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded border ${
                                q.customerType === 'existing'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {q.customerType === 'existing' ? 'Existing Customer' : 'New Customer'}
                            </span>
                          </div>
                          {q.companyName && q.name && (
                            <p className="text-xs font-semibold text-slate-600 mt-0.5 leading-tight">
                              {q.name}
                            </p>
                          )}
                          <p className="text-[11px] text-slate-500 truncate max-w-[220px] mt-0.5">
                            {q.phone ? `${q.phone}${q.email ? ' • ' : ''}` : ''}
                            {q.email ? (
                              <a
                                href={`mailto:${q.email}`}
                                className="text-primary hover:underline font-medium"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {q.email}
                              </a>
                            ) : null}
                          </p>
                          {q.gstin && (
                            <span className="text-[10px] text-slate-500 font-mono font-semibold block">
                              GST: {q.gstin}
                            </span>
                          )}
                        </td>

                        {/* Products Dropdown Component */}
                        <td className="py-3.5 px-4 whitespace-nowrap min-w-[210px]">
                          <ProductsTableDropdown quotation={q} />
                        </td>

                        {/* Total Amount (rounded integer, no decimals) */}
                        <td className="py-3.5 px-4 text-right font-mono font-black text-navy text-sm">
                          {totalAmt > 0 ? formatInvoiceCurrency(totalAmt) : 'Best Wholesale'}
                        </td>

                        {/* Date */}
                        <td className="py-3.5 px-4 text-center text-secondaryText text-[11px] whitespace-nowrap">
                          {formatDate(q.createdAt)}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-left whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            {isGenerated ? (
                              <>
                                {/* View Invoice Button */}
                                <button
                                  type="button"
                                  onClick={() => handleOpenDocModal(q, 'invoice')}
                                  className="px-3 py-1.5 rounded-xl bg-navy hover:bg-slate-800 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                                  title="View & Print Official GST Tax Invoice"
                                >
                                  <Receipt className="w-3.5 h-3.5" />
                                  <span>View Invoice</span>
                                </button>

                                {/* Email Invoice Button */}
                                <button
                                  type="button"
                                  onClick={() => handleSendEmail(q)}
                                  className="p-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-primary transition-all cursor-pointer"
                                  title="Email invoice to customer"
                                >
                                  <Mail className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              /* Create Invoice Button */
                              <button
                                type="button"
                                onClick={() => handleGenerateInvoice(q._id)}
                                disabled={generatingId === q._id}
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                title="Create Official Tax Invoice for this Quotation"
                              >
                                {generatingId === q._id ? (
                                  <Spinner size="xs" />
                                ) : (
                                  <Plus className="w-3.5 h-3.5" />
                                )}
                                <span>Create Invoice</span>
                              </button>
                            )}

                            {/* View Quotation Button */}
                            <button
                              type="button"
                              onClick={() => handleOpenDocModal(q, 'quotation')}
                              className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 font-bold text-xs transition-all flex items-center gap-1 cursor-pointer"
                              title="View Quotation Details"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Quotation</span>
                            </button>

                            {/* Edit Button */}
                            <button
                              type="button"
                              onClick={() => setEditingQuotation(q)}
                              className="px-2.5 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-all flex items-center gap-1 cursor-pointer"
                              title="Edit Billing Address, To, Invoice/Enq/Date/Delivery & Items"
                            >
                              <Edit className="w-3 h-3" />
                              <span>Edit</span>
                            </button>

                            {/* Delete Button */}
                            <button
                              type="button"
                              onClick={() => handleDeleteInvoiceQuotation(q)}
                              className="px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition-all flex items-center gap-1 cursor-pointer"
                              title="Delete this quotation / invoice"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Component - strictly 10 per page */}
            <Pagination
              page={page}
              totalPages={pagination.pages}
              totalItems={pagination.total}
              onPageChange={setPage}
              itemName="invoices"
            />
          </>
        ) : (
          <div className="p-16 text-center text-slate-500 text-xs">
            No quotation requests or invoices match your filter criteria.
          </div>
        )}
      </div>

      <Modal
        isOpen={isManualInvoiceOpen}
        onClose={() => setIsManualInvoiceOpen(false)}
        title="Create Manual Tax Invoice"
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleManualInvoiceSubmit} className="space-y-5 text-xs">
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Customer name *</span>
              <input
                required
                value={manualInvoiceForm.name}
                onChange={(event) => setManualInvoiceForm({ ...manualInvoiceForm, name: event.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Email (optional)</span>
              <input
                type="email"
                value={manualInvoiceForm.email}
                onChange={(event) => setManualInvoiceForm({ ...manualInvoiceForm, email: event.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Phone</span>
              <input
                value={manualInvoiceForm.phone}
                onChange={(event) => setManualInvoiceForm({ ...manualInvoiceForm, phone: event.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Company</span>
              <input
                value={manualInvoiceForm.companyName}
                onChange={(event) => setManualInvoiceForm({ ...manualInvoiceForm, companyName: event.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">GSTIN</span>
              <input
                value={manualInvoiceForm.gstin}
                onChange={(event) => setManualInvoiceForm({ ...manualInvoiceForm, gstin: event.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Delivery location</span>
              <input
                value={manualInvoiceForm.deliveryLocation}
                onChange={(event) => setManualInvoiceForm({ ...manualInvoiceForm, deliveryLocation: event.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h4 className="font-black text-navy">Invoice items</h4>
              <button
                type="button"
                onClick={handleAddManualInvoiceItem}
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 font-bold text-primary hover:bg-blue-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add item
              </button>
            </div>
            {manualInvoiceForm.items.map((item, index) => (
              <div key={index} className="grid grid-cols-1 items-end gap-2 rounded-2xl border border-slate-200 p-3 sm:grid-cols-12">
                <label className="space-y-1 sm:col-span-5">
                  <span className="font-bold text-slate-700">Description *</span>
                  <input
                    required
                    value={item.description}
                    onChange={(event) => updateManualInvoiceItem(index, 'description', event.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-bold text-slate-700">HSN</span>
                  <input
                    value={item.hsn}
                    onChange={(event) => updateManualInvoiceItem(index, 'hsn', event.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-bold text-slate-700">Quantity *</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={item.quantity}
                    onChange={(event) => updateManualInvoiceItem(index, 'quantity', event.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-bold text-slate-700">Unit rate *</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={item.rate}
                    onChange={(event) => updateManualInvoiceItem(index, 'rate', event.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => handleRemoveManualInvoiceItem(index)}
                  disabled={manualInvoiceForm.items.length === 1}
                  aria-label={`Remove invoice item ${index + 1}`}
                  className="justify-self-start rounded-lg p-2 text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 sm:col-span-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </section>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Delivery charge</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={manualInvoiceForm.deliveryCharge}
                onChange={(event) => setManualInvoiceForm({ ...manualInvoiceForm, deliveryCharge: event.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Tax rate (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={manualInvoiceForm.taxRate}
                onChange={(event) => setManualInvoiceForm({ ...manualInvoiceForm, taxRate: event.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Payment terms</span>
              <input
                value={manualInvoiceForm.paymentTerms}
                onChange={(event) => setManualInvoiceForm({ ...manualInvoiceForm, paymentTerms: event.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Delivery terms</span>
              <input
                value={manualInvoiceForm.deliveryTerms}
                onChange={(event) => setManualInvoiceForm({ ...manualInvoiceForm, deliveryTerms: event.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-bold text-slate-700">Notes</span>
            <textarea
              rows="2"
              value={manualInvoiceForm.notes}
              onChange={(event) => setManualInvoiceForm({ ...manualInvoiceForm, notes: event.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </label>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsManualInvoiceOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSavingManualInvoice}>
              {isSavingManualInvoice ? <Spinner size="xs" /> : <Receipt className="mr-1.5 h-4 w-4" />}
              Generate Invoice
            </Button>
          </div>
        </form>
      </Modal>

      {/* Invoice & Quotation Viewer Modal rendered in Portal with fixed header & independent scrolling */}
      {viewingQuotation &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[200] bg-slate-950/75 backdrop-blur-sm flex items-start justify-center pt-4 sm:pt-6 pb-4 px-2 sm:px-4 print:p-0 print:bg-white">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden print:shadow-none print:w-full print:max-w-none print:max-h-none">
              {/* Fixed Modal Top Bar */}
              <div className="bg-slate-900 text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0 print:hidden">
                <div className="flex flex-wrap items-center gap-3">
                  <Receipt className="w-5 h-5 text-amber-400" />
                  <span className="font-bold text-sm tracking-wide">
                    {viewMode === 'invoice' ? 'INVOICE' : 'QUOTATION'}
                  </span>
                  <div className="flex items-center gap-1 ml-2 sm:ml-4 bg-slate-800 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setViewMode('invoice')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        viewMode === 'invoice'
                          ? 'bg-primary text-white shadow-xs'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Invoice View
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('quotation')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        viewMode === 'quotation'
                          ? 'bg-primary text-white shadow-xs'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Quotation View
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('excel')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                        viewMode === 'excel'
                          ? 'bg-[#217346] text-white shadow-xs'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Excel View</span>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setViewingQuotation(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Close document viewer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Independently Scrollable Invoice / Quotation Body */}
              <div className={`flex-1 min-h-0 overflow-y-auto overscroll-contain ${viewMode === 'excel' ? 'p-3 sm:p-5 bg-slate-50/60' : 'p-0 bg-white'} print:p-0 print:overflow-visible`}>
                {viewMode === 'excel' ? (
                  <QuotationExcelViewer
                    data={viewingQuotation}
                    mode={viewingQuotation.invoiceGenerated ? 'invoice' : 'quotation'}
                    onClose={() => setViewingQuotation(null)}
                    onGenerateInvoice={() => handleGenerateInvoice(viewingQuotation._id)}
                    onSendEmail={() => handleSendEmail(viewingQuotation)}
                  />
                ) : (
                  <div className="bg-white">
                    <BalumuniInvoice
                      data={viewingQuotation}
                      mode={viewMode === 'quotation' ? 'quotation' : 'invoice'}
                      onClose={() => setViewingQuotation(null)}
                      onGenerateInvoice={() => handleGenerateInvoice(viewingQuotation._id)}
                      onSendEmail={() => handleSendEmail(viewingQuotation, viewMode)}
                      onEdit={() => setEditingQuotation(viewingQuotation)}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      <EditQuotationModal
        isOpen={Boolean(editingQuotation)}
        quotation={editingQuotation}
        mode={viewMode === 'invoice' || editingQuotation?.invoiceGenerated ? 'invoice' : 'quotation'}
        onClose={() => setEditingQuotation(null)}
        onSaved={(updatedDoc) => {
          if (updatedDoc && viewingQuotation?._id === updatedDoc._id) {
            setViewingQuotation(updatedDoc);
          }
          fetchInvoices();
        }}
      />
    </div>
  );
};

export default AdminInvoicesPage;
