import React, { useState, useEffect, useMemo } from 'react';
import {
  Package,
  Plus,
  Search,
  Edit3,
  Trash2,
  Eye,
  RefreshCw,
  Calendar,
  Building2,
  Receipt,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Spinner } from '../../components/common/Spinner';
import { formatDate, formatInvoiceCurrency, roundInvoiceAmount } from '../../utils/formatters';
import { showSuccessAlert, showErrorAlert, showConfirmDialog, showToast } from '../../utils/alerts';

const DEFAULT_CATEGORIES = [
  'PIX',
  'Fevicol',
  'Fevicol-related items',
  'Belt',
  'Chains',
  'Bearings',
  'Motors',
  'Gearbox',
  'Pulleys & Bushes',
  'JK Fenner',
  'NBC',
  'SKF',
  'FAG',
  'Timken',
  'NTN',
  'Siemens',
  'Crompton',
  'ABB',
  'Bharat Bijlee',
  'Shanthi Gears',
  'Vignesh Gears',
  'Others',
];

const SUPPLIER_PRODUCT_PRESETS = [
  'PIX',
  'Fevicol',
  'Fevicol-related items',
  'Belt',
  'Bearings',
  'Chains',
  'Motors',
  'Gearbox',
  'Pulleys & Bushes',
  'JK Fenner',
  'NBC',
  'SKF',
  'FAG',
  'Timken',
  'NTN',
  'Siemens',
  'Crompton',
  'ABB',
  'Bharat Bijlee',
  'Shanthi Gears',
  'Vignesh Gears',
];

const createEmptyForm = () => ({
  productName: '',
  companyName: '',
  productCategory: 'PIX',
  customCategory: '',
  brand: '',
  partNumber: '',
  quantity: '1',
  unit: 'NOS',
  unitPrice: '',
  discountPercentage: '0',
  supplierName: '',
  supplierProducts: ['PIX'],
  customSupplierProduct: '',
  otherProductChecked: false,
  supplierPhone: '',
  supplierEmail: '',
  notificationEmail: '',
  supplierGstin: '',
  supplierAddress: '',
  purchaseDate: new Date().toISOString().split('T')[0],
  invoiceNumber: '',
  invoiceDate: new Date().toISOString().split('T')[0],
  paymentStatus: 'Paid',
  paymentMode: 'Bank Transfer / NEFT',
  notes: '',
});

export const AdminPurchaseManagementPage = () => {
  const [records, setRecords] = useState([]);
  const [allRecordsForMeta, setAllRecordsForMeta] = useState([]);
  const [matchingSuppliers, setMatchingSuppliers] = useState([]);
  const [summary, setSummary] = useState({ totalRecords: 0, totalSpend: 0, totalQuantity: 0 });
  const [dynamicCategories, setDynamicCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(createEmptyForm);
  const [saving, setSaving] = useState(false);

  const [viewingRecord, setViewingRecord] = useState(null);

  const categoryOptions = useMemo(() => {
    const seen = new Set();
    const list = [];
    const add = (v) => {
      const cleaned = String(v || '').trim();
      if (!cleaned || /^others?$/i.test(cleaned)) return;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(cleaned);
      }
    };
    DEFAULT_CATEGORIES.forEach(add);
    (dynamicCategories || []).forEach((c) => add(c.name));
    (allRecordsForMeta || []).forEach((r) => {
      add(r.productCategory);
      if (Array.isArray(r.supplierProducts)) r.supplierProducts.forEach(add);
    });
    list.push('Others');
    return list;
  }, [dynamicCategories, allRecordsForMeta]);

  const filterButtonCategories = useMemo(() => {
    const seen = new Set();
    const list = [];
    const add = (v) => {
      const cleaned = String(v || '').trim();
      if (!cleaned || /^others?$/i.test(cleaned)) return;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(cleaned);
      }
    };
    ['PIX', 'Fevicol', 'Fevicol-related items', 'Bearings', 'Belt', 'Chains', 'Motors', 'Gearbox', 'JK Fenner'].forEach(add);
    (allRecordsForMeta || []).forEach((r) => {
      add(r.productCategory);
      if (Array.isArray(r.supplierProducts)) r.supplierProducts.forEach(add);
    });
    return list;
  }, [allRecordsForMeta]);

  const knownSupplierNames = useMemo(() => {
    const seen = new Set();
    const list = [];
    (allRecordsForMeta || []).forEach((r) => {
      const s = String(r.supplierName || '').trim();
      if (s && !seen.has(s.toLowerCase())) {
        seen.add(s.toLowerCase());
        list.push(s);
      }
    });
    return list;
  }, [allRecordsForMeta]);

  const { grossAmount, discountAmount, finalTotalPrice } = useMemo(() => {
    const qty = Number(formData.quantity) || 0;
    const price = Number(formData.unitPrice) || 0;
    const discPct = Math.max(0, Math.min(100, Number(formData.discountPercentage) || 0));
    const gross = roundInvoiceAmount(qty * price);
    const discAmt = roundInvoiceAmount(gross * (discPct / 100));
    const finalTotal = roundInvoiceAmount(Math.max(0, gross - discAmt));
    return { grossAmount: gross, discountAmount: discAmt, finalTotalPrice: finalTotal };
  }, [formData.quantity, formData.unitPrice, formData.discountPercentage]);

  const fetchRecords = async () => {
    setLoading(true);
    try {
      const [recRes, allRes, catRes] = await Promise.all([
        api.get('/purchase-records', {
          params: {
            search: search.trim() || undefined,
            category: categoryFilter || undefined,
            supplier: supplierFilter || undefined,
            paymentStatus: paymentFilter || undefined,
          },
        }),
        api.get('/purchase-records', { params: { limit: 500 } }).catch(() => null),
        api.get('/categories').catch(() => ({ data: { data: [] } })),
      ]);
      if (recRes.data?.success) {
        setRecords(recRes.data.data || []);
        setMatchingSuppliers(recRes.data.matchingSuppliers || []);
        setSummary(recRes.data.summary || { totalRecords: 0, totalSpend: 0, totalQuantity: 0 });
      }
      if (allRes?.data?.success) {
        setAllRecordsForMeta(allRes.data.data || []);
      } else if (recRes.data?.success && !categoryFilter && !supplierFilter && !paymentFilter && !search.trim()) {
        setAllRecordsForMeta(recRes.data.data || []);
      }
      if (catRes?.data?.data) {
        setDynamicCategories(catRes.data.data);
      }
    } catch (err) {
      showErrorAlert('Load Failed', err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, [categoryFilter, supplierFilter, paymentFilter]);

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData(createEmptyForm());
    setIsFormOpen(true);
  };

  const handleOpenEdit = (rec) => {
    setEditingId(rec._id);
    const existingSupplierProds = Array.isArray(rec.supplierProducts) && rec.supplierProducts.length > 0
      ? rec.supplierProducts
      : rec.productCategory
      ? [rec.productCategory]
      : [];
    const customExisting = existingSupplierProds.filter(
      (p) => !SUPPLIER_PRODUCT_PRESETS.some((pre) => pre.toLowerCase() === String(p).toLowerCase())
    );
    setFormData({
      productName: rec.productName || '',
      companyName: rec.companyName || '',
      productCategory: rec.productCategory || 'PIX',
      customCategory: '',
      brand: rec.brand || '',
      partNumber: rec.partNumber || '',
      quantity: String(rec.quantity ?? 1),
      unit: rec.unit || 'NOS',
      unitPrice: String(rec.unitPrice ?? ''),
      discountPercentage: String(rec.discountPercentage ?? 0),
      supplierName: rec.supplierName || '',
      supplierProducts: existingSupplierProds.filter((p) =>
        SUPPLIER_PRODUCT_PRESETS.some((pre) => pre.toLowerCase() === String(p).toLowerCase())
      ),
      customSupplierProduct: customExisting.join(', '),
      otherProductChecked: customExisting.length > 0,
      supplierPhone: rec.supplierPhone || '',
      supplierEmail: rec.supplierEmail || '',
      notificationEmail: rec.notificationEmail || rec.supplierEmail || '',
      supplierGstin: rec.supplierGstin || '',
      supplierAddress: rec.supplierAddress || '',
      purchaseDate: rec.purchaseDate ? new Date(rec.purchaseDate).toISOString().split('T')[0] : '',
      invoiceNumber: rec.invoiceNumber || '',
      invoiceDate: rec.invoiceDate ? new Date(rec.invoiceDate).toISOString().split('T')[0] : '',
      paymentStatus: rec.paymentStatus || 'Paid',
      paymentMode: rec.paymentMode || 'Bank Transfer / NEFT',
      notes: rec.notes || '',
    });
    setIsFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.companyName.trim()) {
      showErrorAlert('Validation Error', 'Company Name is mandatory. Please enter the company name.');
      return;
    }
    if (!formData.productName.trim() || !formData.supplierName.trim()) {
      showErrorAlert('Validation Error', 'Product Name and Supplier Name are required.');
      return;
    }
    if (/^others?$/i.test(formData.productCategory) && !formData.customCategory.trim()) {
      showErrorAlert('Validation Error', 'Please enter the product / category name when "Others" is selected.');
      return;
    }
    if (formData.otherProductChecked && !formData.customSupplierProduct.trim()) {
      showErrorAlert('Validation Error', 'Please enter the custom product name when "Others" is selected under supplier products.');
      return;
    }
    setSaving(true);
    try {
      const customExtras = formData.otherProductChecked
        ? formData.customSupplierProduct
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
      const mergedSupplierProducts = [
        ...new Set([
          ...(formData.supplierProducts || []),
          ...customExtras,
          /^others?$/i.test(formData.productCategory)
            ? formData.customCategory.trim()
            : formData.productCategory,
        ].filter(Boolean)),
      ];
      const payload = {
        ...formData,
        companyName: formData.companyName.trim(),
        customCategory: formData.customCategory.trim(),
        supplierProducts: mergedSupplierProducts,
        notificationEmail: (formData.notificationEmail || formData.supplierEmail || '').trim(),
        quantity: Number(formData.quantity),
        unitPrice: Number(formData.unitPrice),
        discountPercentage: Math.max(0, Math.min(100, Number(formData.discountPercentage) || 0)),
        grossAmount,
        discountAmount,
        totalPrice: finalTotalPrice,
      };
      if (editingId) {
        await api.put(`/purchase-records/${editingId}`, payload);
        showSuccessAlert('Purchase Updated', 'Purchase record has been updated successfully.');
      } else {
        const res = await api.post('/purchase-records', payload);
        showSuccessAlert(
          'Purchase Recorded',
          res.data?.message || 'Product purchase entry saved to database.'
        );
      }
      setIsFormOpen(false);
      fetchRecords();
    } catch (err) {
      showErrorAlert('Save Failed', err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rec) => {
    const confirmed = await showConfirmDialog(
      'Delete Purchase Record?',
      `Remove "${rec.productName}" purchase entry from ${rec.supplierName}?`
    );
    if (!confirmed) return;
    try {
      await api.delete(`/purchase-records/${rec._id}`);
      showToast('Purchase record deleted');
      fetchRecords();
    } catch (err) {
      showErrorAlert('Delete Failed', err.response?.data?.message || err.message);
    }
  };

  const getPaymentBadge = (status) => {
    if (status === 'Paid') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (status === 'Partial') return 'bg-amber-50 text-amber-800 border-amber-200';
    return 'bg-rose-50 text-rose-800 border-rose-200';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-primary bg-blue-50 px-2 py-0.5 rounded border border-blue-200 inline-block">
            BALUMUNI AND ASSOCIATES • INVENTORY PROCUREMENT
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-navy uppercase tracking-wide mt-1 flex items-center gap-2">
            <Package className="w-6 h-6 text-primary" />
            <span>Purchase Management</span>
          </h1>
          <p className="text-xs text-secondaryText mt-1">
            Record and manage purchased product entries, supplier details, invoice references, and procurement totals.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchRecords}
            className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
            title="Refresh records"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <Button variant="primary" size="sm" onClick={handleOpenAdd}>
            <Plus className="w-4 h-4 mr-1.5" />
            <span>New Purchase Entry</span>
          </Button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Purchase Entries</p>
            <p className="text-2xl font-black text-navy font-mono mt-1">{summary.totalRecords}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-primary flex items-center justify-center">
            <Receipt className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Units Purchased</p>
            <p className="text-2xl font-black text-navy font-mono mt-1">{summary.totalQuantity}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Purchase Spend</p>
            <p className="text-2xl font-black text-emerald-700 font-mono mt-1">
              {formatInvoiceCurrency(summary.totalSpend)}
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Dynamic Product Category Filter Buttons & Matching Suppliers */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-navy">
            Filter by Product Category &amp; View Suppliers
          </span>
          {(categoryFilter || supplierFilter) && (
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('');
                setSupplierFilter('');
              }}
              className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
            >
              Clear Product / Supplier Filters
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('');
              setSupplierFilter('');
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
              !categoryFilter
                ? 'bg-navy text-white border-navy shadow-sm'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:text-primary'
            }`}
          >
            All Products
          </button>
          {filterButtonCategories.map((cat) => {
            const isActive = categoryFilter.toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategoryFilter(isActive ? '' : cat);
                  setSupplierFilter('');
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  isActive
                    ? 'bg-primary text-white border-primary shadow-sm'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-300 hover:text-primary'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Dynamic Matching Suppliers List for Selected Product Category */}
        {categoryFilter && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <p className="text-xs font-bold text-navy">
              Suppliers supplying <span className="text-primary">{categoryFilter}</span> ({matchingSuppliers.length}):
            </p>
            {matchingSuppliers.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                No suppliers found for &ldquo;{categoryFilter}&rdquo; in purchase records yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {matchingSuppliers.map((sup) => {
                  const isSupActive = supplierFilter.toLowerCase() === sup.supplierName.toLowerCase();
                  return (
                    <button
                      key={sup.supplierName}
                      type="button"
                      onClick={() => setSupplierFilter(isSupActive ? '' : sup.supplierName)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        isSupActive
                          ? 'bg-blue-50 border-primary ring-2 ring-primary/20'
                          : 'bg-slate-50 border-slate-200 hover:border-primary/50 hover:bg-blue-50/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-black text-navy text-xs truncate">{sup.supplierName}</p>
                          {sup.companyName && (
                            <p className="text-[11px] font-semibold text-primary truncate">{sup.companyName}</p>
                          )}
                        </div>
                        <span className="text-[10px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded shrink-0">
                          {sup.orderCount} {sup.orderCount === 1 ? 'order' : 'orders'}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 truncate">
                        {[sup.supplierPhone, sup.supplierEmail].filter(Boolean).join(' • ') || 'No contact info'}
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-1.5 pt-1.5 border-t border-slate-200/70">
                        <span className="text-[10px] text-slate-600 truncate">
                          {sup.products.slice(0, 3).join(', ')}
                          {sup.products.length > 3 ? ` +${sup.products.length - 3}` : ''}
                        </span>
                        <span className="text-[11px] font-mono font-black text-emerald-700 shrink-0">
                          {formatInvoiceCurrency(sup.totalSpend)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchRecords();
          }}
          className="flex items-center gap-2 flex-1 min-w-[240px]"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product, brand, supplier, invoice #..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <Button type="submit" variant="secondary" size="sm">
            Search
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-navy"
          >
            <option value="">All Categories</option>
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-navy"
          >
            <option value="">All Payment Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Pending">Pending</option>
            <option value="Partial">Partial</option>
          </select>
        </div>
      </div>

      {/* Purchase Records Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 flex justify-center">
            <Spinner size="lg" />
          </div>
        ) : records.length === 0 ? (
          <div className="p-16 text-center text-xs text-slate-500">
            No purchase records found. Click &ldquo;New Purchase Entry&rdquo; to record a product purchase.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-navy font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3.5 px-4">Product &amp; Brand</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4 text-center">Qty</th>
                  <th className="py-3.5 px-4 text-right">Unit Price</th>
                  <th className="py-3.5 px-4 text-right">Discount</th>
                  <th className="py-3.5 px-4 text-right">Final Total</th>
                  <th className="py-3.5 px-4">Supplier</th>
                  <th className="py-3.5 px-4">Invoice / Bill</th>
                  <th className="py-3.5 px-4">Purchase Date</th>
                  <th className="py-3.5 px-4 text-center">Payment</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((rec) => (
                  <tr key={rec._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-bold text-navy">{rec.productName}</p>
                      <p className="text-[11px] text-slate-500">
                        {rec.brand || '—'} {rec.partNumber ? `• #${rec.partNumber}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-700">
                      <span>{rec.productCategory}</span>
                      {Array.isArray(rec.supplierProducts) && rec.supplierProducts.length > 1 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {rec.supplierProducts
                            .filter((p) => p.toLowerCase() !== String(rec.productCategory || '').toLowerCase())
                            .slice(0, 3)
                            .map((sp) => (
                              <span key={sp} className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-primary border border-blue-200">
                                {sp}
                              </span>
                            ))}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-navy">
                      {rec.quantity} {rec.unit || 'NOS'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-700">
                      {formatInvoiceCurrency(rec.unitPrice)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-amber-800 whitespace-nowrap">
                      <span className="font-bold">{Number(rec.discountPercentage) || 0}%</span>
                      {Number(rec.discountAmount) > 0 && (
                        <span className="block text-[10px] text-amber-700">
                          -{formatInvoiceCurrency(rec.discountAmount)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black text-emerald-700">
                      {formatInvoiceCurrency(rec.totalPrice)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-800">{rec.supplierName}</p>
                      {rec.companyName && <p className="text-[11px] font-semibold text-primary">{rec.companyName}</p>}
                      {rec.supplierPhone && <p className="text-[10px] font-mono text-slate-500">{rec.supplierPhone}</p>}
                      {rec.supplierEmail && (
                        <a href={`mailto:${rec.supplierEmail}`} className="text-[10px] text-primary hover:underline block">
                          {rec.supplierEmail}
                        </a>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {rec.invoiceNumber || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {formatDate(rec.purchaseDate)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${getPaymentBadge(rec.paymentStatus)}`}>
                        {rec.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingRecord(rec)}
                          className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-primary border border-blue-200 cursor-pointer"
                          title="View Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(rec)}
                          className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 cursor-pointer"
                          title="Edit Purchase"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(rec)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                          title="Delete Purchase"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Purchase Entry Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingId ? 'Edit Purchase Entry' : 'Add New Purchase Entry'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-5 text-xs text-darkText">
          {/* Product Details */}
          <div className="space-y-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <h4 className="font-black text-navy uppercase tracking-wider text-[11px]">Product Information</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="space-y-1 sm:col-span-2 lg:col-span-1">
                <span className="font-bold text-slate-700">Company Name</span>
                <input
                  required
                  value={formData.companyName}
                  onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                  placeholder="e.g. Balumuni Mills Pvt Ltd"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-semibold"
                />
              </label>
              <label className="space-y-1 sm:col-span-2 lg:col-span-2">
                <span className="font-bold text-slate-700">Product Name</span>
                <input
                  required
                  value={formData.productName}
                  onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
                  placeholder="e.g. SKF Deep Groove Ball Bearing 6205"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Product Category</span>
                <select
                  required
                  value={formData.productCategory}
                  onChange={(e) => setFormData({ ...formData, productCategory: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-semibold"
                >
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </label>
              {/^others?$/i.test(formData.productCategory) && (
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-bold text-primary">Enter New Category Name</span>
                  <input
                    required
                    value={formData.customCategory}
                    onChange={(e) => setFormData({ ...formData, customCategory: e.target.value })}
                    placeholder="e.g. Couplings / Oil Seals (saved automatically for future use)"
                    className="w-full px-3 py-2 border-2 border-primary/40 rounded-xl bg-blue-50/40 font-semibold"
                  />
                </label>
              )}
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Brand</span>
                <input
                  value={formData.brand}
                  onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                  placeholder="e.g. SKF / PIX / NBC"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Part Number</span>
                <input
                  value={formData.partNumber}
                  onChange={(e) => setFormData({ ...formData, partNumber: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Unit</span>
                <select
                  value={formData.unit}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="NOS">NOS</option>
                  <option value="PCS">PCS</option>
                  <option value="SETS">SETS</option>
                  <option value="BOXES">BOXES</option>
                  <option value="METERS">METERS</option>
                  <option value="KGS">KGS</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Quantity</span>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono font-bold"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Unit Price (₹)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={formData.unitPrice}
                  onChange={(e) => setFormData({ ...formData, unitPrice: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono font-bold"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Discount Percentage (%)</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={formData.discountPercentage}
                  onChange={(e) => setFormData({ ...formData, discountPercentage: e.target.value })}
                  placeholder="e.g. 10"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono font-bold text-amber-800"
                />
              </label>
              <div className="space-y-1">
                <span className="font-bold text-slate-700 block">Gross Subtotal</span>
                <div className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-100 font-mono font-bold text-slate-800">
                  {formatInvoiceCurrency(grossAmount)}
                </div>
              </div>
              <div className="space-y-1">
                <span className="font-bold text-slate-700 block">Discount Amount</span>
                <div className="w-full px-3 py-2 border border-amber-300 rounded-xl bg-amber-50 font-mono font-bold text-amber-900">
                  - {formatInvoiceCurrency(discountAmount)}
                </div>
              </div>
              <div className="space-y-1">
                <span className="font-bold text-slate-700 block">Final Purchase Amount</span>
                <div className="w-full px-3 py-2 border border-emerald-300 rounded-xl bg-emerald-50 font-mono font-black text-emerald-900">
                  {formatInvoiceCurrency(finalTotalPrice)}
                </div>
              </div>
            </div>
          </div>

          {/* Supplier Details */}
          <div className="space-y-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <h4 className="font-black text-navy uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-primary" />
              <span>Supplier Details</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Supplier Name</span>
                <input
                  required
                  list="purchase-suppliers-list"
                  value={formData.supplierName}
                  onChange={(e) => setFormData({ ...formData, supplierName: e.target.value })}
                  placeholder="Enter or pick supplier"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                />
                <datalist id="purchase-suppliers-list">
                  {knownSupplierNames.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Supplier Phone</span>
                <input
                  value={formData.supplierPhone}
                  onChange={(e) => setFormData({ ...formData, supplierPhone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Supplier GSTIN</span>
                <input
                  value={formData.supplierGstin}
                  onChange={(e) => setFormData({ ...formData, supplierGstin: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Supplier Email</span>
                <input
                  type="email"
                  value={formData.supplierEmail}
                  onChange={(e) => setFormData({ ...formData, supplierEmail: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Notification Email (Purchase Alert)</span>
                <input
                  type="email"
                  value={formData.notificationEmail}
                  onChange={(e) => setFormData({ ...formData, notificationEmail: e.target.value })}
                  placeholder="Auto-sends email on save"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Supplier Address</span>
                <input
                  value={formData.supplierAddress}
                  onChange={(e) => setFormData({ ...formData, supplierAddress: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                />
              </label>
            </div>

            {/* Select Types of Products Purchased from this Supplier (incl. PIX, Fevicol, Fevicol-related items, Others) */}
            <div className="pt-2 border-t border-slate-200 space-y-2">
              <span className="font-bold text-slate-700 block">
                Product Types Purchased from this Supplier
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SUPPLIER_PRODUCT_PRESETS.map((prod) => {
                  const selected = (formData.supplierProducts || []).some(
                    (p) => p.toLowerCase() === prod.toLowerCase()
                  );
                  return (
                    <button
                      key={prod}
                      type="button"
                      onClick={() => {
                        setFormData((prev) => {
                          const exists = (prev.supplierProducts || []).some(
                            (p) => p.toLowerCase() === prod.toLowerCase()
                          );
                          return {
                            ...prev,
                            supplierProducts: exists
                              ? prev.supplierProducts.filter((p) => p.toLowerCase() !== prod.toLowerCase())
                              : [...(prev.supplierProducts || []), prod],
                          };
                        });
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                        selected
                          ? 'bg-primary text-white border-primary shadow-xs'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-blue-50 hover:border-blue-300'
                      }`}
                    >
                      {prod}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      otherProductChecked: !prev.otherProductChecked,
                    }))
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                    formData.otherProductChecked
                      ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-amber-50 hover:border-amber-300'
                  }`}
                >
                  Others
                </button>
              </div>
              {formData.otherProductChecked && (
                <input
                  type="text"
                  required
                  value={formData.customSupplierProduct}
                  onChange={(e) => setFormData({ ...formData, customSupplierProduct: e.target.value })}
                  placeholder="Enter other product name(s), comma separated (e.g. Grease, Oil Seals)"
                  className="w-full px-3 py-2 border-2 border-primary/40 rounded-xl bg-blue-50/40 font-semibold"
                />
              )}
            </div>
          </div>

          {/* Invoice / Bill Details & Dates */}
          <div className="space-y-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <h4 className="font-black text-navy uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-primary" />
              <span>Purchase Date &amp; Invoice / Bill Details</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Purchase Date</span>
                <input
                  type="date"
                  required
                  value={formData.purchaseDate}
                  onChange={(e) => setFormData({ ...formData, purchaseDate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Invoice / Bill No.</span>
                <input
                  value={formData.invoiceNumber}
                  onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })}
                  placeholder="e.g. INV-2026-042"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Invoice / Bill Date</span>
                <input
                  type="date"
                  value={formData.invoiceDate}
                  onChange={(e) => setFormData({ ...formData, invoiceDate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Payment Status</span>
                <select
                  value={formData.paymentStatus}
                  onChange={(e) => setFormData({ ...formData, paymentStatus: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold"
                >
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                  <option value="Partial">Partial</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Payment Mode</span>
                <input
                  value={formData.paymentMode}
                  onChange={(e) => setFormData({ ...formData, paymentMode: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Notes / Remarks</span>
                <input
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                />
              </label>
            </div>
          </div>

          <div className="pt-2 border-t flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              {editingId ? 'Update Purchase Entry' : 'Save Purchase Entry'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Purchase Record Details Modal */}
      <Modal
        isOpen={Boolean(viewingRecord)}
        onClose={() => setViewingRecord(null)}
        title="Purchase Record Details"
        maxWidth="max-w-xl"
      >
        {viewingRecord && (
          <div className="space-y-4 text-xs text-darkText">
            <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div><span className="text-slate-500 block">Product Name</span><strong className="text-navy">{viewingRecord.productName}</strong></div>
              <div><span className="text-slate-500 block">Category</span><strong>{viewingRecord.productCategory}</strong></div>
              <div><span className="text-slate-500 block">Brand</span><strong>{viewingRecord.brand || '—'}</strong></div>
              <div><span className="text-slate-500 block">Part Number</span><strong className="font-mono">{viewingRecord.partNumber || '—'}</strong></div>
              <div><span className="text-slate-500 block">Quantity</span><strong className="font-mono">{viewingRecord.quantity} {viewingRecord.unit}</strong></div>
              <div><span className="text-slate-500 block">Unit Price</span><strong className="font-mono">{formatInvoiceCurrency(viewingRecord.unitPrice)}</strong></div>
              <div><span className="text-slate-500 block">Gross Subtotal</span><strong className="font-mono">{formatInvoiceCurrency(viewingRecord.grossAmount || roundInvoiceAmount(Number(viewingRecord.quantity) * Number(viewingRecord.unitPrice)))}</strong></div>
              <div><span className="text-slate-500 block">Discount ({Number(viewingRecord.discountPercentage) || 0}%)</span><strong className="font-mono text-amber-800">- {formatInvoiceCurrency(viewingRecord.discountAmount || 0)}</strong></div>
              <div className="col-span-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex justify-between items-center">
                <span className="font-bold text-emerald-900">Final Purchase Amount</span>
                <strong className="font-mono text-base text-emerald-900">{formatInvoiceCurrency(viewingRecord.totalPrice)}</strong>
              </div>
              <div><span className="text-slate-500 block">Supplier Name</span><strong>{viewingRecord.supplierName}</strong></div>
              <div>
                <span className="text-slate-500 block">Supplier Products</span>
                <strong>
                  {Array.isArray(viewingRecord.supplierProducts) && viewingRecord.supplierProducts.length > 0
                    ? viewingRecord.supplierProducts.join(', ')
                    : viewingRecord.productCategory || '—'}
                </strong>
              </div>
              <div><span className="text-slate-500 block">Supplier Phone</span><strong className="font-mono">{viewingRecord.supplierPhone || '—'}</strong></div>
              <div><span className="text-slate-500 block">Supplier GSTIN</span><strong className="font-mono">{viewingRecord.supplierGstin || '—'}</strong></div>
              <div><span className="text-slate-500 block">Company Name</span><strong className="text-navy">{viewingRecord.companyName || '—'}</strong></div>
              <div><span className="text-slate-500 block">Supplier Email</span>{viewingRecord.supplierEmail ? <a href={`mailto:${viewingRecord.supplierEmail}`} className="font-bold text-primary hover:underline">{viewingRecord.supplierEmail}</a> : <strong>—</strong>}</div>
              <div className="col-span-2"><span className="text-slate-500 block">Supplier Address</span><strong>{viewingRecord.supplierAddress || '—'}</strong></div>
              <div><span className="text-slate-500 block">Purchase Date</span><strong>{formatDate(viewingRecord.purchaseDate)}</strong></div>
              <div><span className="text-slate-500 block">Invoice / Bill No.</span><strong className="font-mono">{viewingRecord.invoiceNumber || '—'}</strong></div>
              <div><span className="text-slate-500 block">Payment Status</span><strong>{viewingRecord.paymentStatus}</strong></div>
              <div><span className="text-slate-500 block">Payment Mode</span><strong>{viewingRecord.paymentMode || '—'}</strong></div>
              {viewingRecord.notes && <div className="col-span-2"><span className="text-slate-500 block">Notes</span><p>{viewingRecord.notes}</p></div>}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setViewingRecord(null)}>Close</Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const target = viewingRecord;
                  setViewingRecord(null);
                  handleOpenEdit(target);
                }}
              >
                Edit Entry
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AdminPurchaseManagementPage;
