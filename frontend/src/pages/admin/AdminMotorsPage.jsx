import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Cog,
  Search,
  Plus,
  Eye,
  Edit3,
  Trash2,
  RefreshCw,
  FileText,
  Send,
  MousePointerClick,
  ArrowRight,
  Package,
} from 'lucide-react';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Spinner } from '../../components/common/Spinner';
import { InteractivePdfDocumentViewer } from '../../components/common/InteractivePdfDocumentViewer';
import { formatDate, formatInvoiceCurrency, roundInvoiceAmount } from '../../utils/formatters';
import { showSuccessAlert, showErrorAlert, showConfirmDialog, showToast } from '../../utils/alerts';

const TYPE_OPTIONS = ['KW', 'HP', 'Others'];
const EFFICIENCY_OPTIONS = ['IE2', 'IE3', 'IE4', 'IE5', 'Others'];
const POLE_OPTIONS = ['2', '4', '6', '8', 'Others'];
const RPM_OPTIONS = ['150', '1000', '1500', '30000', 'Others'];
const MATERIAL_OPTIONS = ['Cast Iron', 'Aluminium', 'Others'];
const FRAME_OPTIONS = ['Foot', 'Flange', 'Others'];
const STATUS_OPTIONS = ['new', 'reviewed', 'quoted', 'closed'];

const createEmptyMotor = () => ({
  brand: '',
  type: 'KW',
  efficiency: 'IE2',
  pole: '4',
  rpm: '1500',
  material: 'Cast Iron',
  ip: '',
  frame: 'Foot',
  frameLength: '',
  ratingValue: '',
  quantity: '1',
  companyName: '',
  customerName: '',
  customerPhone: '',
  customerEmail: '',
  notes: '',
  status: 'new',
});

const createEmptyOthers = () => ({
  type: '',
  efficiency: '',
  pole: '',
  rpm: '',
  material: '',
  frame: '',
});

const MOTOR_BRAND_KEYWORDS = ['motor', 'siemens', 'crompton', 'cromton', 'abb', 'bharat bijlee', 'bharath bijili', 'bbl'];

const isMotorCatalog = (cat) => {
  const blob = `${cat?.title || ''} ${cat?.brand || ''} ${cat?.categoryName || ''} ${cat?.fileName || ''}`.toLowerCase();
  return MOTOR_BRAND_KEYWORDS.some((kw) => blob.includes(kw));
};

export const AdminMotorsPage = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('entries'); // 'entries' | 'pdfs'

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [efficiencyFilter, setEfficiencyFilter] = useState('');
  const [materialFilter, setMaterialFilter] = useState('');
  const [frameFilter, setFrameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [viewingEntry, setViewingEntry] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(createEmptyMotor);
  const [otherValues, setOtherValues] = useState(createEmptyOthers);
  const [saving, setSaving] = useState(false);

  // Motor PDF & Datasheet Integration State (Req 13)
  const [allCatalogs, setAllCatalogs] = useState([]);
  const [showAllCatalogs, setShowAllCatalogs] = useState(false);
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [catalogProducts, setCatalogProducts] = useState([]);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfSearch, setPdfSearch] = useState('');
  const [pdfViewMode, setPdfViewMode] = useState('canvas'); // 'canvas' | 'sheet'
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [enquiryQty, setEnquiryQty] = useState(1);
  const [customerEnquiryForm, setCustomerEnquiryForm] = useState({
    name: '',
    companyName: '',
    email: '',
    phone: '',
    gstin: '',
    deliveryLocation: '',
    notes: '',
  });
  const [generatingEnquiry, setGeneratingEnquiry] = useState(false);

  const motorCatalogs = useMemo(() => {
    const filtered = allCatalogs.filter(isMotorCatalog);
    return showAllCatalogs || filtered.length === 0 ? allCatalogs : filtered;
  }, [allCatalogs, showAllCatalogs]);

  const activeCatalogMeta = useMemo(
    () => motorCatalogs.find((c) => String(c._id) === String(selectedCatalogId)) || null,
    [motorCatalogs, selectedCatalogId]
  );

  const fetchEntries = async () => {
    setLoading(true);
    try {
      const res = await api.get('/motors', {
        params: {
          search: search.trim() || undefined,
          type: typeFilter || undefined,
          efficiency: efficiencyFilter || undefined,
          material: materialFilter || undefined,
          frame: frameFilter || undefined,
          status: statusFilter || undefined,
        },
      });
      if (res.data?.success) {
        setEntries(res.data.data || []);
      }
    } catch (err) {
      showErrorAlert('Load Failed', err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchMotorCatalogs = async () => {
    try {
      const res = await api.get('/pdf-catalog/admin').catch(() => api.get('/pdf-catalog'));
      const list = res?.data?.data || res?.data?.catalogs || [];
      // Exclude Admin-Only private PDFs here so they appear exclusively in Manual Quotation Creation
      const arr = (Array.isArray(list) ? list : []).filter((c) => !c.isAdminOnly);
      setAllCatalogs(arr);
      const motors = arr.filter(isMotorCatalog);
      const defaultList = motors.length > 0 ? motors : arr;
      if (defaultList.length > 0 && !selectedCatalogId) {
        setSelectedCatalogId(String(defaultList[0]._id));
      }
    } catch (err) {
      console.warn('[Motor Catalog Load Warning]', err.message);
    }
  };

  useEffect(() => {
    fetchEntries();
  }, [typeFilter, efficiencyFilter, materialFilter, frameFilter, statusFilter]);

  useEffect(() => {
    fetchMotorCatalogs();
  }, []);

  useEffect(() => {
    if (!selectedCatalogId) {
      setCatalogProducts([]);
      return;
    }
    let cancelled = false;
    const loadProducts = async () => {
      setPdfLoading(true);
      try {
        const res = await api.get('/pdf-catalog', {
          params: { catalogId: selectedCatalogId, page: 1, limit: 1500 },
        });
        if (cancelled) return;
        const payload = res?.data?.categories ? res.data : res?.data?.data || res?.data || {};
        const flat = [];
        for (const cat of payload.categories || []) {
          for (const sub of cat.subcategories || []) {
            for (const prod of sub.products || []) {
              flat.push({
                ...prod,
                categoryName: prod.categoryName || cat.name || 'Motors',
                brand: prod.brand || payload.brand || '',
                mrp: Number(prod.mrp) || Number(prod.wholesalePrice) || 0,
                discountPercentage:
                  prod.discountPercentage !== undefined
                    ? Number(prod.discountPercentage)
                    : Number(payload.discountPercentage) || 48,
              });
            }
          }
        }
        setCatalogProducts(flat);
        if (flat.length > 0) setSelectedProduct(flat[0]);
      } catch (err) {
        if (!cancelled) setCatalogProducts([]);
      } finally {
        if (!cancelled) setPdfLoading(false);
      }
    };
    loadProducts();
    return () => {
      cancelled = true;
    };
  }, [selectedCatalogId]);

  const visibleProducts = useMemo(() => {
    const q = pdfSearch.trim().toLowerCase();
    const list = q
      ? catalogProducts.filter((p) =>
          `${p.partNumber || ''} ${p.name || ''} ${p.brand || ''} ${p.specifications || ''}`
            .toLowerCase()
            .includes(q)
        )
      : catalogProducts;
    return list.slice(0, 150);
  }, [catalogProducts, pdfSearch]);

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData(createEmptyMotor());
    setOtherValues(createEmptyOthers());
    setIsFormOpen(true);
  };

  const splitPresetOrOther = (val, options, fallback) => {
    const raw = String(val || '').trim();
    if (!raw) return { select: fallback, other: '' };
    const matched = options.find((o) => o !== 'Others' && o.toLowerCase() === raw.toLowerCase());
    if (matched) return { select: matched, other: '' };
    return { select: 'Others', other: raw };
  };

  const handleOpenEdit = (entry) => {
    setEditingId(entry._id);
    const mat = entry.material || (entry.cast === 'Iron' ? 'Cast Iron' : entry.cast) || 'Cast Iron';
    const typePair = splitPresetOrOther(entry.type, TYPE_OPTIONS, 'KW');
    const effPair = splitPresetOrOther(entry.efficiency, EFFICIENCY_OPTIONS, 'IE2');
    const polePair = splitPresetOrOther(entry.pole, POLE_OPTIONS, '4');
    const rpmPair = splitPresetOrOther(entry.rpm, RPM_OPTIONS, '1500');
    const matPair = splitPresetOrOther(mat, MATERIAL_OPTIONS, 'Cast Iron');
    const framePair = splitPresetOrOther(entry.frame, FRAME_OPTIONS, 'Foot');

    setFormData({
      brand: entry.brand || '',
      type: typePair.select,
      efficiency: effPair.select,
      pole: polePair.select,
      rpm: rpmPair.select,
      material: matPair.select,
      ip: entry.ip || '',
      frame: framePair.select,
      frameLength: entry.frameLength || '',
      ratingValue: entry.ratingValue || '',
      quantity: String(entry.quantity || 1),
      companyName: entry.companyName || '',
      customerName: entry.customerName || '',
      customerPhone: entry.customerPhone || '',
      customerEmail: entry.customerEmail || '',
      notes: entry.notes || '',
      status: entry.status || 'new',
    });
    setOtherValues({
      type: typePair.other,
      efficiency: effPair.other,
      pole: polePair.other,
      rpm: rpmPair.other,
      material: matPair.other,
      frame: framePair.other,
    });
    setIsFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const resolveVal = (field) =>
      formData[field] === 'Others' ? (otherValues[field] || '').trim() : String(formData[field] || '').trim();

    for (const key of ['type', 'efficiency', 'pole', 'rpm', 'material', 'frame']) {
      if (formData[key] === 'Others' && !(otherValues[key] || '').trim()) {
        showErrorAlert('Validation Error', `Please enter the custom value for ${key}.`);
        return;
      }
    }
    if (!formData.ip.trim() || !formData.frameLength.trim()) {
      showErrorAlert('Validation Error', 'IP and Frame Length are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...formData,
        type: resolveVal('type'),
        efficiency: resolveVal('efficiency'),
        pole: resolveVal('pole'),
        rpm: resolveVal('rpm'),
        material: resolveVal('material'),
        frame: resolveVal('frame'),
        quantity: Math.max(1, Number(formData.quantity) || 1),
      };
      if (editingId) {
        await api.put(`/motors/${editingId}`, payload);
        showSuccessAlert('Motor Updated', 'Motor entry and linked quotation updated successfully.');
      } else {
        await api.post('/motors', payload);
        showSuccessAlert('Motor Added', 'Motor entry saved and synced to Quotations successfully.');
      }
      setIsFormOpen(false);
      fetchEntries();
    } catch (err) {
      showErrorAlert('Save Failed', err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry) => {
    const confirmed = await showConfirmDialog(
      'Delete Motor Entry?',
      `Delete ${entry.type} / ${entry.efficiency} / ${entry.pole} Pole motor entry?`
    );
    if (!confirmed) return;
    try {
      await api.delete(`/motors/${entry._id}`);
      showToast('Motor entry deleted');
      fetchEntries();
    } catch (err) {
      showErrorAlert('Delete Failed', err.response?.data?.message || err.message);
    }
  };

  // Generate Enquiry directly from selected Motor PDF / Datasheet product -> saved in Enquiry Management
  const handleGenerateMotorEnquiry = async (e) => {
    e.preventDefault();
    if (!selectedProduct) {
      showErrorAlert('Select Product', 'Click a product from the Motor PDF or datasheet first.');
      return;
    }
    if (!customerEnquiryForm.name.trim() || !customerEnquiryForm.email.trim()) {
      showErrorAlert('Customer Details Required', 'Customer Name and Email are required.');
      return;
    }

    setGeneratingEnquiry(true);
    try {
      const qty = Math.max(1, Number(enquiryQty) || 1);
      const mrp = roundInvoiceAmount(Number(selectedProduct.mrp) || Number(selectedProduct.wholesalePrice) || 1000);
      const disc = Number(selectedProduct.discountPercentage ?? activeCatalogMeta?.discountPercentage ?? 48);
      const rate = roundInvoiceAmount(mrp * (1 - disc / 100));
      const amount = roundInvoiceAmount(rate * qty);

      const res = await api.post('/enquiries', {
        name: customerEnquiryForm.name.trim(),
        companyName: customerEnquiryForm.companyName.trim(),
        email: customerEnquiryForm.email.trim(),
        phone: customerEnquiryForm.phone.trim(),
        gstin: customerEnquiryForm.gstin.trim(),
        deliveryLocation: customerEnquiryForm.deliveryLocation.trim(),
        subject: `Motor Enquiry: ${selectedProduct.brand || activeCatalogMeta?.brand || 'Motor'} ${selectedProduct.partNumber || selectedProduct.name}`,
        message:
          customerEnquiryForm.notes.trim() ||
          `Generated from Admin Motor PDF (${activeCatalogMeta?.fileName || 'Motor Catalog'}). Part: ${selectedProduct.partNumber}.`,
        enquiryType: 'rfq',
        brand: selectedProduct.brand || activeCatalogMeta?.brand || 'Motors',
        partNumber: selectedProduct.partNumber || selectedProduct.name,
        quantity: qty,
        targetPrice: amount,
        items: [
          {
            category: selectedProduct.categoryName || 'Motors',
            brand: selectedProduct.brand || activeCatalogMeta?.brand || 'Motors',
            partNumber: selectedProduct.partNumber || selectedProduct.name,
            name: selectedProduct.name || selectedProduct.partNumber,
            description: selectedProduct.name || selectedProduct.specifications || selectedProduct.partNumber,
            hsn: selectedProduct.hsn || '8501',
            quantity: qty,
            mrp,
            discountPercentage: disc,
            rate,
            amount,
          },
        ],
      });

      if (res.data?.success) {
        showSuccessAlert(
          'Motor Enquiry Created!',
          'Enquiry saved to Enquiry Management and linked Quotation is ready. Redirecting to Quotation page...'
        );
        navigate('/admin/quotations');
      }
    } catch (err) {
      showErrorAlert('Enquiry Failed', err.response?.data?.message || err.message);
    } finally {
      setGeneratingEnquiry(false);
    }
  };

  const getStatusBadge = (st) => {
    switch (st) {
      case 'quoted':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'reviewed':
        return 'bg-blue-50 text-primary border-blue-200';
      case 'closed':
        return 'bg-slate-100 text-slate-600 border-slate-300';
      default:
        return 'bg-amber-50 text-amber-800 border-amber-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-primary bg-blue-50 px-2 py-0.5 rounded border border-blue-200 inline-block">
            BALUMUNI AND ASSOCIATES • DEDICATED MOTOR SECTION
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-navy uppercase tracking-wide mt-1 flex items-center gap-2">
            <Cog className="w-6 h-6 text-primary" />
            <span>Motor</span>
          </h1>
          <p className="text-xs text-secondaryText mt-1">
            Manage submitted motor specifications, view uploaded Motor PDFs/datasheets, select products, and generate enquiries directly to Quotation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              fetchEntries();
              fetchMotorCatalogs();
            }}
            className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <Button variant="primary" size="sm" onClick={handleOpenAdd}>
            <Plus className="w-4 h-4 mr-1.5" />
            <span>Add Motor Entry</span>
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('entries')}
          className={`px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === 'entries'
              ? 'bg-navy text-white shadow-md'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Motor Entries ({entries.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('pdfs')}
          className={`px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'pdfs'
              ? 'bg-navy text-white shadow-md'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <FileText className="w-4 h-4 text-amber-400" />
          <span>Motor PDFs, Datasheets &amp; Generate Enquiry ({motorCatalogs.length})</span>
        </button>
      </div>

      {activeTab === 'entries' && (
        <>
          {/* Filters */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchEntries();
              }}
              className="flex items-center gap-2 flex-1 min-w-[220px]"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search IP, frame length, brand, customer..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs"
                />
              </div>
              <Button type="submit" variant="secondary" size="sm">Search</Button>
            </form>

            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold">
              <option value="">All Types</option>
              {TYPE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>

            <select value={efficiencyFilter} onChange={(e) => setEfficiencyFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold">
              <option value="">All Efficiency</option>
              {EFFICIENCY_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>

            <select value={materialFilter} onChange={(e) => setMaterialFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold">
              <option value="">All Material</option>
              {MATERIAL_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>

            <select value={frameFilter} onChange={(e) => setFrameFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold">
              <option value="">All Frame</option>
              {FRAME_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>

            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold">
              <option value="">All Status</option>
              {STATUS_OPTIONS.map((o) => <option key={o} value={o}>{o.toUpperCase()}</option>)}
            </select>
          </div>

          {/* Table */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
            {loading ? (
              <div className="py-20 flex justify-center"><Spinner size="lg" /></div>
            ) : entries.length === 0 ? (
              <div className="p-16 text-center text-xs text-slate-500">
                No motor entries submitted yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-navy font-bold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3.5 px-4">Type</th>
                      <th className="py-3.5 px-4">Efficiency</th>
                      <th className="py-3.5 px-4">Pole</th>
                      <th className="py-3.5 px-4">RPM</th>
                      <th className="py-3.5 px-4">Material</th>
                      <th className="py-3.5 px-4">IP</th>
                      <th className="py-3.5 px-4">Frame</th>
                      <th className="py-3.5 px-4">Frame Length</th>
                      <th className="py-3.5 px-4">Customer / Brand</th>
                      <th className="py-3.5 px-4 text-center">Status</th>
                      <th className="py-3.5 px-4">Date</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {entries.map((entry) => (
                      <tr key={entry._id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-black text-navy">{entry.type}</td>
                        <td className="py-3 px-4 font-bold text-primary">{entry.efficiency}</td>
                        <td className="py-3 px-4 font-mono">{entry.pole}</td>
                        <td className="py-3 px-4 font-mono">{entry.rpm}</td>
                        <td className="py-3 px-4 font-semibold">{entry.material || (entry.cast === 'Iron' ? 'Cast Iron' : entry.cast)}</td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-800">{entry.ip}</td>
                        <td className="py-3 px-4">{entry.frame}</td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-800">{entry.frameLength}</td>
                        <td className="py-3 px-4">
                          {entry.companyName ? (
                            <>
                              <p className="font-black text-navy text-sm">{entry.companyName}</p>
                              <p className="text-xs font-semibold text-slate-600">{entry.customerName || '—'}</p>
                            </>
                          ) : (
                            <p className="font-bold text-slate-800">{entry.customerName || '—'}</p>
                          )}
                          <p className="text-[11px] text-slate-500">
                            {entry.brand || ''}{entry.brand && entry.customerPhone ? ' • ' : ''}{entry.customerPhone || ''}
                          </p>
                          {entry.quotationNumber && (
                            <button
                              type="button"
                              onClick={() => navigate('/admin/quotations')}
                              className="mt-0.5 inline-block text-[10px] font-mono font-bold text-primary bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded hover:bg-blue-100 cursor-pointer"
                              title="Open in Admin Quotations"
                            >
                              {entry.quotationNumber}
                            </button>
                          )}
                          {entry.customerEmail && (
                            <a href={`mailto:${entry.customerEmail}`} className="text-[10px] text-primary hover:underline block">
                              {entry.customerEmail}
                            </a>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${getStatusBadge(entry.status)}`}>
                            {entry.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{formatDate(entry.createdAt)}</td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewingEntry(entry)}
                              className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-primary border border-blue-200 cursor-pointer"
                              title="View"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(entry)}
                              className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 cursor-pointer"
                              title="Edit"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(entry)}
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                              title="Delete"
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
        </>
      )}

      {/* TAB 2: Motor PDFs, Datasheets & Direct Generate Enquiry Workflow */}
      {activeTab === 'pdfs' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-3">
            <select
              value={selectedCatalogId}
              onChange={(e) => setSelectedCatalogId(e.target.value)}
              className="flex-1 min-w-[240px] px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-navy"
            >
              {motorCatalogs.length === 0 ? (
                <option value="">No Motor PDFs uploaded yet</option>
              ) : (
                motorCatalogs.map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.title || cat.fileName} {cat.brand ? `(${cat.brand})` : ''} — {cat.totalProducts || 0} products
                  </option>
                ))
              )}
            </select>

            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={showAllCatalogs}
                onChange={(e) => setShowAllCatalogs(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Show all uploaded PDFs</span>
            </label>

            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setPdfViewMode('canvas')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                  pdfViewMode === 'canvas' ? 'bg-rose-600 text-white' : 'text-slate-600'
                }`}
              >
                Original PDF
              </button>
              <button
                type="button"
                onClick={() => setPdfViewMode('sheet')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                  pdfViewMode === 'sheet' ? 'bg-primary text-white' : 'text-slate-600'
                }`}
              >
                Datasheet Table
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8 bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden min-h-[560px] flex flex-col">
              <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={pdfSearch}
                    onChange={(e) => setPdfSearch(e.target.value)}
                    placeholder="Search motor part / HP / KW..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
                <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                  <MousePointerClick className="w-3.5 h-3.5 text-primary" />
                  Click product to select for enquiry
                </span>
              </div>

              {pdfLoading ? (
                <div className="flex-1 flex items-center justify-center py-24"><Spinner size="lg" /></div>
              ) : pdfViewMode === 'canvas' && activeCatalogMeta ? (
                <div className="flex-1 min-h-[520px]">
                  <InteractivePdfDocumentViewer
                    pdfUrl={activeCatalogMeta.fileUrl || ''}
                    catalogId={String(activeCatalogMeta._id || selectedCatalogId)}
                    title={activeCatalogMeta.title || activeCatalogMeta.fileName}
                    fileName={activeCatalogMeta.fileName || 'Motor.pdf'}
                    searchTerm={pdfSearch}
                    onSearchChange={setPdfSearch}
                    brandName={activeCatalogMeta.brand || 'Motors'}
                    availableProducts={catalogProducts}
                    selectedProduct={selectedProduct}
                    onSelectProduct={(prod) => {
                      setSelectedProduct(prod);
                      showToast(`Selected ${prod.partNumber || prod.name}`);
                    }}
                    discountPercentage={activeCatalogMeta.discountPercentage ?? 48}
                  />
                </div>
              ) : visibleProducts.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-12 text-xs text-slate-500 space-y-2">
                  <Package className="w-8 h-8 text-slate-300" />
                  <p>No datasheet items found. Upload a Motor PDF in PDF Catalog Import or switch view.</p>
                </div>
              ) : (
                <div className="max-h-[520px] overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-navy font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-2.5 px-3">Part #</th>
                        <th className="py-2.5 px-3">Description</th>
                        <th className="py-2.5 px-3 text-right">MRP</th>
                        <th className="py-2.5 px-3 text-right">Net Rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleProducts.map((p, idx) => {
                        const mrp = roundInvoiceAmount(p.mrp || 0);
                        const disc = Number(p.discountPercentage ?? activeCatalogMeta?.discountPercentage ?? 48);
                        const rate = roundInvoiceAmount(mrp * (1 - disc / 100));
                        const isSel = selectedProduct?.partNumber === p.partNumber;
                        return (
                          <tr
                            key={`${p.partNumber}-${idx}`}
                            onClick={() => setSelectedProduct(p)}
                            className={`cursor-pointer ${isSel ? 'bg-blue-50 font-semibold' : 'hover:bg-slate-50'}`}
                          >
                            <td className="py-2 px-3 font-mono font-black text-navy">{p.partNumber}</td>
                            <td className="py-2 px-3 text-slate-700">{p.name}</td>
                            <td className="py-2 px-3 text-right font-mono text-slate-500">{formatInvoiceCurrency(mrp)}</td>
                            <td className="py-2 px-3 text-right font-mono font-black text-emerald-700">{formatInvoiceCurrency(rate)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Generate Enquiry Form */}
            <form
              onSubmit={handleGenerateMotorEnquiry}
              className="xl:col-span-4 bg-white rounded-3xl border border-slate-200 shadow-xs p-5 space-y-3.5 text-xs"
            >
              <h3 className="text-sm font-black text-navy uppercase tracking-wide border-b border-slate-100 pb-2">
                Generate Enquiry from Motor PDF
              </h3>

              {selectedProduct ? (
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 space-y-1">
                  <p className="font-mono font-black text-primary text-xs">{selectedProduct.partNumber}</p>
                  <p className="font-semibold text-navy">{selectedProduct.name}</p>
                  <p className="text-[11px] text-slate-600">
                    MRP: {formatInvoiceCurrency(selectedProduct.mrp || 0)} • Disc: {selectedProduct.discountPercentage ?? 48}%
                  </p>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-slate-400 text-center">
                  Click a product in the Motor PDF or Datasheet table to auto-fill details.
                </div>
              )}

              <input
                type="number"
                min="1"
                value={enquiryQty}
                onChange={(e) => setEnquiryQty(e.target.value)}
                placeholder="Quantity"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
              />
              <input
                required
                placeholder="Customer Name"
                value={customerEnquiryForm.name}
                onChange={(e) => setCustomerEnquiryForm({ ...customerEnquiryForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                placeholder="Company Name"
                value={customerEnquiryForm.companyName}
                onChange={(e) => setCustomerEnquiryForm({ ...customerEnquiryForm, companyName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                type="email"
                required
                placeholder="Customer Email"
                value={customerEnquiryForm.email}
                onChange={(e) => setCustomerEnquiryForm({ ...customerEnquiryForm, email: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                placeholder="Phone Number"
                value={customerEnquiryForm.phone}
                onChange={(e) => setCustomerEnquiryForm({ ...customerEnquiryForm, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                placeholder="GSTIN"
                value={customerEnquiryForm.gstin}
                onChange={(e) => setCustomerEnquiryForm({ ...customerEnquiryForm, gstin: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
              <input
                placeholder="Delivery Location"
                value={customerEnquiryForm.deliveryLocation}
                onChange={(e) => setCustomerEnquiryForm({ ...customerEnquiryForm, deliveryLocation: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
              <textarea
                rows={2}
                placeholder="Notes / Remarks"
                value={customerEnquiryForm.notes}
                onChange={(e) => setCustomerEnquiryForm({ ...customerEnquiryForm, notes: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />

              <Button type="submit" variant="primary" size="md" isLoading={generatingEnquiry} className="w-full font-black flex items-center justify-center gap-1.5">
                <Send className="w-3.5 h-3.5" />
                <span>Generate Enquiry &amp; Go to Quotation</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingId ? 'Edit Motor Entry' : 'Add Motor Entry'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs text-darkText">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Type</label>
              <select value={formData.type} onChange={(e) => setFormData({ ...formData, type: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
                {TYPE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
              {formData.type === 'Others' && (
                <input required value={otherValues.type} onChange={(e) => setOtherValues({ ...otherValues, type: e.target.value })} placeholder="Custom Type" className="w-full px-3 py-1.5 border-2 border-primary/40 rounded-xl bg-blue-50/40 font-semibold" />
              )}
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Efficiency</label>
              <select value={formData.efficiency} onChange={(e) => setFormData({ ...formData, efficiency: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
                {EFFICIENCY_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
              {formData.efficiency === 'Others' && (
                <input required value={otherValues.efficiency} onChange={(e) => setOtherValues({ ...otherValues, efficiency: e.target.value })} placeholder="Custom Efficiency" className="w-full px-3 py-1.5 border-2 border-primary/40 rounded-xl bg-blue-50/40 font-semibold" />
              )}
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Pole</label>
              <select value={formData.pole} onChange={(e) => setFormData({ ...formData, pole: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
                {POLE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
              {formData.pole === 'Others' && (
                <input required value={otherValues.pole} onChange={(e) => setOtherValues({ ...otherValues, pole: e.target.value })} placeholder="Custom Pole" className="w-full px-3 py-1.5 border-2 border-primary/40 rounded-xl bg-blue-50/40 font-semibold" />
              )}
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">RPM</label>
              <select value={formData.rpm} onChange={(e) => setFormData({ ...formData, rpm: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
                {RPM_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
              {formData.rpm === 'Others' && (
                <input required value={otherValues.rpm} onChange={(e) => setOtherValues({ ...otherValues, rpm: e.target.value })} placeholder="Custom RPM" className="w-full px-3 py-1.5 border-2 border-primary/40 rounded-xl bg-blue-50/40 font-semibold" />
              )}
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Material</label>
              <select value={formData.material} onChange={(e) => setFormData({ ...formData, material: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
                {MATERIAL_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
              {formData.material === 'Others' && (
                <input required value={otherValues.material} onChange={(e) => setOtherValues({ ...otherValues, material: e.target.value })} placeholder="Custom Material" className="w-full px-3 py-1.5 border-2 border-primary/40 rounded-xl bg-blue-50/40 font-semibold" />
              )}
            </div>
            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">IP</span>
              <input required value={formData.ip} onChange={(e) => setFormData({ ...formData, ip: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
            </label>
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Frame</label>
              <select value={formData.frame} onChange={(e) => setFormData({ ...formData, frame: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
                {FRAME_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
              {formData.frame === 'Others' && (
                <input required value={otherValues.frame} onChange={(e) => setOtherValues({ ...otherValues, frame: e.target.value })} placeholder="Custom Frame" className="w-full px-3 py-1.5 border-2 border-primary/40 rounded-xl bg-blue-50/40 font-semibold" />
              )}
            </div>
            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Frame Length</span>
              <input required value={formData.frameLength} onChange={(e) => setFormData({ ...formData, frameLength: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Brand</span>
              <input value={formData.brand} onChange={(e) => setFormData({ ...formData, brand: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Rating Value</span>
              <input value={formData.ratingValue} onChange={(e) => setFormData({ ...formData, ratingValue: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Status</span>
              <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold uppercase">
                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Company Name</span>
              <input value={formData.companyName} onChange={(e) => setFormData({ ...formData, companyName: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Customer Name</span>
              <input value={formData.customerName} onChange={(e) => setFormData({ ...formData, customerName: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Phone</span>
              <input value={formData.customerPhone} onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
            </label>
            <label className="space-y-1 sm:col-span-3">
              <span className="font-bold text-slate-700">Email</span>
              <input type="email" value={formData.customerEmail} onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-bold text-slate-700">Notes</span>
            <textarea rows={2} value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
          </label>

          <div className="pt-2 border-t flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsFormOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              {editingId ? 'Update Entry' : 'Save Entry'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        isOpen={Boolean(viewingEntry)}
        onClose={() => setViewingEntry(null)}
        title="Motor Entry Details"
        maxWidth="max-w-lg"
      >
        {viewingEntry && (
          <div className="space-y-3 text-xs text-darkText">
            <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div><span className="text-slate-500 block">Type</span><strong className="text-navy">{viewingEntry.type}</strong></div>
              <div><span className="text-slate-500 block">Efficiency</span><strong className="text-primary">{viewingEntry.efficiency}</strong></div>
              <div><span className="text-slate-500 block">Pole</span><strong className="font-mono">{viewingEntry.pole}</strong></div>
              <div><span className="text-slate-500 block">RPM</span><strong className="font-mono">{viewingEntry.rpm}</strong></div>
              <div><span className="text-slate-500 block">Material</span><strong>{viewingEntry.material || (viewingEntry.cast === 'Iron' ? 'Cast Iron' : viewingEntry.cast)}</strong></div>
              <div><span className="text-slate-500 block">IP</span><strong className="font-mono">{viewingEntry.ip}</strong></div>
              <div><span className="text-slate-500 block">Frame</span><strong>{viewingEntry.frame}</strong></div>
              <div><span className="text-slate-500 block">Frame Length</span><strong className="font-mono">{viewingEntry.frameLength}</strong></div>
              <div><span className="text-slate-500 block">Brand</span><strong>{viewingEntry.brand || '—'}</strong></div>
              <div><span className="text-slate-500 block">Quantity</span><strong className="font-mono">{viewingEntry.quantity || 1}</strong></div>
              <div><span className="text-slate-500 block">Company Name</span><strong className="text-navy">{viewingEntry.companyName || '—'}</strong></div>
              <div><span className="text-slate-500 block">Customer Name</span><strong>{viewingEntry.customerName || '—'}</strong></div>
              <div><span className="text-slate-500 block">Phone</span><strong className="font-mono">{viewingEntry.customerPhone || '—'}</strong></div>
              <div><span className="text-slate-500 block">Linked Quotation</span><strong className="font-mono text-primary">{viewingEntry.quotationNumber || '—'}</strong></div>
              <div className="col-span-2">
                <span className="text-slate-500 block">Email</span>
                {viewingEntry.customerEmail ? (
                  <a href={`mailto:${viewingEntry.customerEmail}`} className="font-bold text-primary hover:underline">
                    {viewingEntry.customerEmail}
                  </a>
                ) : (
                  <strong>—</strong>
                )}
              </div>
              {viewingEntry.notes && <div className="col-span-2"><span className="text-slate-500 block">Notes</span><p>{viewingEntry.notes}</p></div>}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setViewingEntry(null)}>Close</Button>
              <Button variant="primary" size="sm" onClick={() => { const e = viewingEntry; setViewingEntry(null); handleOpenEdit(e); }}>Edit</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AdminMotorsPage;
