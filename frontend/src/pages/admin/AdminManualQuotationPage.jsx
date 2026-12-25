import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import {
  FileSpreadsheet,
  Search,
  FileText,
  Plus,
  Trash2,
  Send,
  CheckCircle2,
  Package,
  Layers,
  User,
  RefreshCw,
  Eye,
  X,
  ArrowRight,
  MousePointerClick,
} from 'lucide-react';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Spinner } from '../../components/common/Spinner';
import { InteractivePdfDocumentViewer } from '../../components/common/InteractivePdfDocumentViewer';
import { BalumuniInvoice } from '../../components/common/BalumuniInvoice';
import {
  formatInvoiceCurrency,
  roundInvoiceAmount,
  resolveCustomerDiscount,
} from '../../utils/formatters';
import { showSuccessAlert, showErrorAlert, showToast, showConfirmDialog } from '../../utils/alerts';

const MOTOR_OR_ALL_CATEGORIES = [
  'ALL',
  'Belt',
  'Chains',
  'Bearings',
  'Motors',
  'Gearbox',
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

export const AdminManualQuotationPage = () => {
  const navigate = useNavigate();

  // Catalog state
  const [catalogs, setCatalogs] = useState([]);
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [catalogProducts, setCatalogProducts] = useState([]);
  const [catalogDetail, setCatalogDetail] = useState(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [productLoading, setProductLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('sheet'); // 'sheet' | 'canvas'
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedQty, setSelectedQty] = useState(1);

  // Customers from Customer Directory
  const [customers, setCustomers] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerForm, setCustomerForm] = useState({
    name: '',
    companyName: '',
    email: '',
    phone: '',
    gstin: '',
    deliveryLocation: '',
    paymentTerms: '7 DAYS CREDIT',
    deliveryTerms: 'SELF TO SRIVIL',
    notes: '',
  });
  const [sendEmailAfter, setSendEmailAfter] = useState(true);

  // Quotation cart / line items
  const [lineItems, setLineItems] = useState([]);
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [createdQuotation, setCreatedQuotation] = useState(null);

  const selectedCustomerObj = useMemo(
    () => customers.find((c) => c._id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  // Fetch all admin-uploaded catalogs + customers
  const loadInitialData = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const [catRes, custRes] = await Promise.all([
        api.get('/pdf-catalog/admin'),
        api.get('/users/customers?limit=200').catch(() => ({ data: { data: [] } })),
      ]);

      const rawCats = catRes?.data?.data || catRes?.data?.catalogs || [];
      const list = Array.isArray(rawCats) ? rawCats : [];
      setCatalogs(list);
      if (list.length > 0 && !selectedCatalogId) {
        setSelectedCatalogId(String(list[0]._id));
      }

      const rawCust = custRes?.data?.data || [];
      setCustomers(Array.isArray(rawCust) ? rawCust : []);
    } catch (err) {
      showErrorAlert('Load Failed', err.response?.data?.message || err.message);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Filter catalogs by selected category/brand
  const filteredCatalogs = useMemo(() => {
    if (categoryFilter === 'ALL') return catalogs;
    const q = categoryFilter.toLowerCase();
    return catalogs.filter((c) => {
      const blob = `${c.title || ''} ${c.brand || ''} ${c.categoryName || ''} ${c.fileName || ''}`.toLowerCase();
      if (q === 'crompton') return blob.includes('crompton') || blob.includes('cromton');
      if (q === 'bharat bijlee') return blob.includes('bharat') || blob.includes('bbl');
      if (q === 'jk fenner') return blob.includes('fenner');
      if (q === 'motors') {
        return ['motor', 'siemens', 'crompton', 'cromton', 'abb', 'bharat bijlee', 'bbl'].some((k) =>
          blob.includes(k)
        );
      }
      return blob.includes(q);
    });
  }, [catalogs, categoryFilter]);

  useEffect(() => {
    if (filteredCatalogs.length > 0) {
      const stillVisible = filteredCatalogs.some((c) => String(c._id) === String(selectedCatalogId));
      if (!stillVisible) {
        setSelectedCatalogId(String(filteredCatalogs[0]._id));
      }
    }
  }, [filteredCatalogs, selectedCatalogId]);

  // Load products for the selected PDF catalog
  useEffect(() => {
    if (!selectedCatalogId) {
      setCatalogDetail(null);
      setCatalogProducts([]);
      return;
    }
    let cancelled = false;
    const fetchCatalogProducts = async () => {
      setProductLoading(true);
      try {
        // Use authenticated admin endpoint so Admin-Only private PDFs load seamlessly inside Manual Quotation
        const res = await api.get(`/pdf-catalog/admin/${selectedCatalogId}`);
        if (cancelled) return;
        const payload = res?.data?.categories ? res.data : res?.data?.data || res?.data || {};
        setCatalogDetail(payload);
        const flat = [];
        for (const cat of payload.categories || []) {
          for (const sub of cat.subcategories || []) {
            for (const prod of sub.products || []) {
              flat.push({
                ...prod,
                categoryName: prod.categoryName || cat.name || payload.categoryName || '',
                subcategoryName: prod.subcategoryName || sub.name || '',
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
        setSelectedProduct(null);
      } catch (err) {
        if (!cancelled) {
          console.warn('[Manual Quotation Catalog Fetch]', err.message);
          setCatalogProducts([]);
        }
      } finally {
        if (!cancelled) setProductLoading(false);
      }
    };
    fetchCatalogProducts();
    return () => {
      cancelled = true;
    };
  }, [selectedCatalogId]);

  const activeCatalogMeta = useMemo(
    () => catalogs.find((c) => String(c._id) === String(selectedCatalogId)) || catalogDetail || null,
    [catalogs, selectedCatalogId, catalogDetail]
  );

  // Filter products in table view
  const visibleProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = q
      ? catalogProducts.filter((p) => {
          const hay = `${p.partNumber || ''} ${p.name || ''} ${p.brand || ''} ${p.specifications || ''} ${p.subcategoryName || ''}`.toLowerCase();
          return hay.includes(q);
        })
      : catalogProducts;
    return list.slice(0, 150);
  }, [catalogProducts, searchTerm]);

  // Compute effective customer discount for a product
  const getDiscountForProduct = useCallback(
    (product) => {
      const baseDisc = Number(product?.discountPercentage ?? activeCatalogMeta?.discountPercentage ?? 48);
      if (!selectedCustomerObj) return baseDisc;
      return resolveCustomerDiscount(
        selectedCustomerObj,
        product?.brand || product?.categoryName || activeCatalogMeta?.brand || '',
        baseDisc
      );
    },
    [selectedCustomerObj, activeCatalogMeta]
  );

  // Auto-populate customer fields & recalculate line item discounts when selecting a customer
  const handleSelectCustomer = (custId) => {
    setSelectedCustomerId(custId);
    const cust = customers.find((c) => c._id === custId);
    if (!cust) return;
    setCustomerForm((prev) => ({
      ...prev,
      name: cust.name || '',
      companyName: cust.companyName || '',
      email: cust.email || '',
      phone: cust.phone || '',
      gstin: cust.gstin || '',
      deliveryLocation:
        cust.deliveryAddress ||
        [cust.address?.street, cust.address?.city, cust.address?.state].filter(Boolean).join(', '),
    }));

    setLineItems((prev) =>
      prev.map((item) => {
        const disc = resolveCustomerDiscount(cust, item.brand || item.category || '', item.discountPercentage);
        const rate = roundInvoiceAmount(item.mrp * (1 - disc / 100));
        return {
          ...item,
          discountPercentage: disc,
          rate,
          amount: roundInvoiceAmount(rate * item.quantity),
        };
      })
    );
  };

  // Add selected product from PDF or datasheet into quotation builder
  const handleAddProductToQuotation = (product = selectedProduct, qtyInput = selectedQty) => {
    if (!product) return;
    const qty = Math.max(1, Number(qtyInput) || 1);
    const mrp = roundInvoiceAmount(Number(product.mrp) || Number(product.wholesalePrice) || 0);
    const disc = getDiscountForProduct(product);
    const rate = roundInvoiceAmount(mrp * (1 - disc / 100));
    const amount = roundInvoiceAmount(rate * qty);
    const key = String(product.partNumber || product.name || Date.now());

    setLineItems((prev) => {
      const idx = prev.findIndex((it) => it.partNumber === key);
      if (idx >= 0) {
        const updated = [...prev];
        const nextQty = updated[idx].quantity + qty;
        updated[idx] = {
          ...updated[idx],
          quantity: nextQty,
          amount: roundInvoiceAmount(updated[idx].rate * nextQty),
        };
        return updated;
      }
      return [
        ...prev,
        {
          partNumber: key,
          name: product.name || key,
          description: product.name || product.specifications || key,
          brand: product.brand || activeCatalogMeta?.brand || '',
          category: product.categoryName || activeCatalogMeta?.categoryName || 'Industrial Supplies',
          hsn: product.hsn || '8482',
          mrp,
          discountPercentage: disc,
          rate,
          quantity: qty,
          amount,
        },
      ];
    });
    showToast(`Added ${key} to quotation builder`);
  };

  // SweetAlert confirmation when clicking a specific PDF item to add to cart
  const handleConfirmAddFromPdf = async (prod) => {
    if (!prod) return;
    const disc = getDiscountForProduct(prod);
    const mrp = roundInvoiceAmount(Number(prod.mrp) || Number(prod.wholesalePrice) || 0);
    const rate = roundInvoiceAmount(mrp * (1 - disc / 100));
    const detailsText = `${prod.partNumber || prod.name}${mrp > 0 ? ` • MRP ₹${mrp.toLocaleString('en-IN')} • Disc ${disc}% • Net ₹${rate.toLocaleString('en-IN')}` : ''}`;

    const confirmed = await showConfirmDialog(
      'Do you want to add this item to the cart?',
      detailsText,
      'Yes, Add to Cart'
    );
    if (!confirmed) return;

    setSelectedProduct(prod);
    setSelectedQty(1);
    handleAddProductToQuotation(prod, 1);
  };
  const handleUpdateLineItem = (idx, field, value) => {
    setLineItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const next = { ...item, [field]: value };
        if (['mrp', 'discountPercentage', 'quantity'].includes(field)) {
          const mrp = roundInvoiceAmount(Number(field === 'mrp' ? value : next.mrp) || 0);
          const disc = Math.max(0, Math.min(100, Number(field === 'discountPercentage' ? value : next.discountPercentage) || 0));
          const qty = Math.max(1, Number(field === 'quantity' ? value : next.quantity) || 1);
          next.rate = roundInvoiceAmount(mrp * (1 - disc / 100));
          next.amount = roundInvoiceAmount(next.rate * qty);
        }
        return next;
      })
    );
  };

  const subtotal = useMemo(
    () => roundInvoiceAmount(lineItems.reduce((sum, it) => sum + (Number(it.amount) || 0), 0)),
    [lineItems]
  );
  const roundedDelivery = roundInvoiceAmount(Number(deliveryCharge) || 0);
  const taxAmount = roundInvoiceAmount((subtotal + roundedDelivery) * 0.18);
  const grandTotal = roundInvoiceAmount(subtotal + roundedDelivery + taxAmount);

  const handleGenerateQuotation = async (e) => {
    e.preventDefault();
    if (lineItems.length === 0) {
      showErrorAlert('No Products Selected', 'Click a product from the Datasheet or PDF and add it to the quotation first.');
      return;
    }
    if (!customerForm.name.trim() || (!customerForm.email.trim() && !customerForm.phone.trim())) {
      showErrorAlert('Customer Details Required', 'Please provide Customer Name and at least Email or Phone.');
      return;
    }
    if (sendEmailAfter && (!customerForm.email.trim() || !customerForm.email.includes('@'))) {
      showErrorAlert('Email Required', 'Enter a valid customer email address to send the quotation PDF.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: customerForm.name.trim(),
        companyName: customerForm.companyName.trim(),
        email: customerForm.email.trim(),
        phone: customerForm.phone.trim(),
        gstin: customerForm.gstin.trim(),
        deliveryLocation: customerForm.deliveryLocation.trim(),
        paymentTerms: customerForm.paymentTerms,
        deliveryTerms: customerForm.deliveryTerms,
        notes: customerForm.notes,
        deliveryCharge: roundedDelivery,
        items: lineItems,
        sendEmail: sendEmailAfter,
        status: 'approved',
      };

      const res = await api.post('/enquiries/admin-create', payload);
      if (res.data?.success) {
        setCreatedQuotation(res.data.data);
        showSuccessAlert(
          'Quotation Generated!',
          res.data.message || `Quotation ${res.data.data?.quotationNumber || ''} saved to Quotation Management.`
        );
      }
    } catch (err) {
      showErrorAlert('Generation Failed', err.response?.data?.message || err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-primary bg-blue-50 px-2 py-0.5 rounded border border-blue-200 inline-block">
            BALUMUNI AND ASSOCIATES • SINGLE-PAGE QUOTATION WORKBENCH
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-navy uppercase tracking-wide mt-1 flex items-center gap-2">
            <FileSpreadsheet className="w-6 h-6 text-primary" />
            <span>Manual Quotation</span>
          </h2>
          <p className="text-xs text-secondaryText mt-1">
            Browse all categories and admin-uploaded PDFs, click products directly inside the PDF or datasheet, auto-apply customer discounts, generate a quotation, and email it from one page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadInitialData}
            className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
            title="Refresh catalogs and customers"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <Button variant="secondary" size="sm" onClick={() => navigate('/admin/quotations')}>
            <span>Open Quotation List</span>
            <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
          </Button>
        </div>
      </div>

      {/* Category & PDF Selector Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-black uppercase text-slate-500 flex items-center gap-1 mr-1">
            <Layers className="w-3.5 h-3.5 text-primary" />
            Category:
          </span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-navy"
          >
            {MOTOR_OR_ALL_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c === 'ALL' ? 'All Product Categories' : c}</option>
            ))}
          </select>

          <span className="text-[11px] font-black uppercase text-slate-500 ml-2 flex items-center gap-1">
            <FileText className="w-3.5 h-3.5 text-rose-600" />
            PDF Catalog:
          </span>
          <select
            value={selectedCatalogId}
            onChange={(e) => setSelectedCatalogId(e.target.value)}
            className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-navy"
          >
            {filteredCatalogs.length === 0 ? (
              <option value="">No uploaded PDFs for this category</option>
            ) : (
              filteredCatalogs.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.isAdminOnly ? '🔒 [ADMIN ONLY] ' : ''}
                  {cat.title || cat.fileName} {cat.brand ? `(${cat.brand})` : ''} — {cat.totalProducts || 0} products
                </option>
              ))
            )}
          </select>

          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('sheet')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer transition-all ${
                viewMode === 'sheet' ? 'bg-primary text-white shadow-xs' : 'text-slate-600 hover:text-navy'
              }`}
            >
              Clickable Datasheet
            </button>
            <button
              type="button"
              onClick={() => setViewMode('canvas')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer transition-all ${
                viewMode === 'canvas' ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-600 hover:text-navy'
              }`}
            >
              Original PDF
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Grid: Catalog Browser (Left 7) + Quotation Builder (Right 5) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: Interactive Datasheet / PDF Viewer */}
        <div className="xl:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden flex flex-col min-h-[620px]">
          <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search part number, size, description inside catalog..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
              />
            </div>
            <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
              <MousePointerClick className="w-3.5 h-3.5 text-primary" />
              Click any product to select &amp; add
            </span>
          </div>

          {catalogLoading || productLoading ? (
            <div className="flex-1 flex items-center justify-center py-24">
              <Spinner size="lg" />
            </div>
          ) : viewMode === 'canvas' && activeCatalogMeta ? (
            <div className="flex-1 min-h-[540px]">
              <InteractivePdfDocumentViewer
                pdfUrl={activeCatalogMeta.fileUrl || ''}
                catalogId={String(activeCatalogMeta._id || selectedCatalogId)}
                title={activeCatalogMeta.title || activeCatalogMeta.fileName}
                fileName={activeCatalogMeta.fileName || 'Catalog.pdf'}
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                brandName={activeCatalogMeta.brand || ''}
                availableProducts={catalogProducts}
                selectedProduct={selectedProduct}
                onSelectProduct={handleConfirmAddFromPdf}
                discountPercentage={
                  selectedCustomerObj
                    ? resolveCustomerDiscount(
                        selectedCustomerObj,
                        activeCatalogMeta.brand || '',
                        activeCatalogMeta.discountPercentage ?? 48
                      )
                    : activeCatalogMeta.discountPercentage ?? 48
                }
              />
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center text-xs text-slate-500 space-y-2">
              <Package className="w-10 h-10 text-slate-300" />
              <p className="font-bold text-slate-700">No matching products found in this catalog.</p>
              <p>Try switching to Original PDF view or selecting a different PDF catalog.</p>
            </div>
          ) : (
            <div className="max-h-[560px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-navy font-bold uppercase text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3">Part #</th>
                    <th className="py-2.5 px-3">Product Description</th>
                    <th className="py-2.5 px-3 text-right">MRP</th>
                    <th className="py-2.5 px-3 text-center">Disc %</th>
                    <th className="py-2.5 px-3 text-right">Rate</th>
                    <th className="py-2.5 px-3 text-center">Add</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleProducts.map((p, idx) => {
                    const disc = getDiscountForProduct(p);
                    const mrp = roundInvoiceAmount(p.mrp || p.wholesalePrice || 0);
                    const rate = roundInvoiceAmount(mrp * (1 - disc / 100));
                    const isSelected = selectedProduct?.partNumber === p.partNumber;
                    return (
                      <tr
                        key={`${p.partNumber}-${idx}`}
                        onClick={() => setSelectedProduct(p)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-blue-50 font-semibold' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2 px-3 font-mono font-black text-navy whitespace-nowrap">
                          {p.partNumber}
                        </td>
                        <td className="py-2 px-3 text-slate-700 max-w-[240px] truncate" title={p.name}>
                          {p.name}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-500">
                          {formatInvoiceCurrency(mrp)}
                        </td>
                        <td className="py-2 px-3 text-center font-mono font-bold text-amber-800">
                          {disc}%
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-black text-emerald-700">
                          {formatInvoiceCurrency(rate)}
                        </td>
                        <td className="py-2 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleAddProductToQuotation(p, 1)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary hover:bg-blue-700 text-white font-bold text-[11px] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Selected Product Quick Add Bar */}
          {selectedProduct && (
            <div className="p-3.5 bg-blue-50/90 border-t border-blue-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <p className="font-black text-navy truncate">
                  Selected: <span className="font-mono text-primary">{selectedProduct.partNumber}</span> — {selectedProduct.name}
                </p>
                <p className="text-[11px] text-slate-600 font-semibold">
                  MRP: {formatInvoiceCurrency(selectedProduct.mrp || 0)} • Discount: {getDiscountForProduct(selectedProduct)}% • Net Rate:{' '}
                  <strong className="text-emerald-700">
                    {formatInvoiceCurrency(
                      roundInvoiceAmount(
                        (selectedProduct.mrp || 0) * (1 - getDiscountForProduct(selectedProduct) / 100)
                      )
                    )}
                  </strong>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="number"
                  min="1"
                  value={selectedQty}
                  onChange={(e) => setSelectedQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-16 px-2 py-1.5 rounded-lg border border-blue-300 bg-white text-center font-mono font-bold"
                />
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => handleAddProductToQuotation(selectedProduct, selectedQty)}
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Add to Quotation
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Customer Info + Line Items + Generate Quotation */}
        <form
          onSubmit={handleGenerateQuotation}
          className="xl:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-xs p-5 space-y-4 text-xs"
        >
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <h3 className="text-sm font-black text-navy uppercase tracking-wide flex items-center gap-2">
              <User className="w-4 h-4 text-primary" />
              <span>Customer &amp; Quotation Builder</span>
            </h3>
            {selectedCustomerObj && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-black uppercase">
                {selectedCustomerObj.isNewUser === false ? 'Existing Customer' : 'New Customer'}
              </span>
            )}
          </div>

          {/* Existing Customer Picker */}
          <label className="block space-y-1">
            <span className="font-bold text-slate-700">Select Saved Customer (Auto-Applies Assigned Discount %)</span>
            <select
              value={selectedCustomerId}
              onChange={(e) => handleSelectCustomer(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-semibold text-navy"
            >
              <option value="">-- Enter New Customer Manually --</option>
              {customers.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} {c.companyName ? `(${c.companyName})` : ''} —{' '}
                  {c.customDiscountPercentage > 0 ? `${c.customDiscountPercentage}% Disc` : 'Default Disc'}
                </option>
              ))}
            </select>
          </label>

          {/* Customer Details Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              required
              placeholder="Customer Name *"
              value={customerForm.name}
              onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300"
            />
            <input
              placeholder="Company Name"
              value={customerForm.companyName}
              onChange={(e) => setCustomerForm({ ...customerForm, companyName: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300"
            />
            <input
              type="email"
              placeholder="Email Address *"
              value={customerForm.email}
              onChange={(e) => setCustomerForm({ ...customerForm, email: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300"
            />
            <input
              placeholder="Phone Number *"
              value={customerForm.phone}
              onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300"
            />
            <input
              placeholder="GSTIN"
              value={customerForm.gstin}
              onChange={(e) => setCustomerForm({ ...customerForm, gstin: e.target.value.toUpperCase() })}
              className="px-3 py-2 rounded-xl border border-slate-300 font-mono"
            />
            <input
              placeholder="Delivery Address / City"
              value={customerForm.deliveryLocation}
              onChange={(e) => setCustomerForm({ ...customerForm, deliveryLocation: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>

          {/* Line Items */}
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between">
              <span className="font-black text-navy uppercase tracking-wider text-[11px]">
                Quotation Items ({lineItems.length})
              </span>
              {lineItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setLineItems([])}
                  className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {lineItems.length === 0 ? (
              <div className="p-5 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center text-slate-400">
                Click any product from the Datasheet or PDF to add it here.
              </div>
            ) : (
              <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                {lineItems.map((item, idx) => (
                  <div key={`${item.partNumber}-${idx}`} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono font-black text-navy text-[11px]">{item.partNumber}</p>
                        <p className="text-[11px] text-slate-600 truncate">{item.name}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLineItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      <label className="text-[10px] text-slate-500">
                        MRP
                        <input
                          type="number"
                          min="0"
                          value={item.mrp}
                          onChange={(e) => handleUpdateLineItem(idx, 'mrp', e.target.value)}
                          className="w-full px-2 py-1 rounded border border-slate-300 bg-white font-mono text-navy font-bold"
                        />
                      </label>
                      <label className="text-[10px] text-slate-500">
                        Disc %
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={item.discountPercentage}
                          onChange={(e) => handleUpdateLineItem(idx, 'discountPercentage', e.target.value)}
                          className="w-full px-2 py-1 rounded border border-slate-300 bg-white font-mono text-amber-800 font-bold"
                        />
                      </label>
                      <label className="text-[10px] text-slate-500">
                        Qty
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) => handleUpdateLineItem(idx, 'quantity', e.target.value)}
                          className="w-full px-2 py-1 rounded border border-slate-300 bg-white font-mono text-navy font-bold"
                        />
                      </label>
                      <div className="text-[10px] text-slate-500">
                        Amount
                        <div className="px-2 py-1 rounded bg-emerald-50 border border-emerald-200 font-mono font-black text-emerald-800">
                          {formatInvoiceCurrency(item.amount)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Totals Summary */}
          <div className="p-3.5 rounded-2xl bg-slate-900 text-white space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-300">Subtotal</span>
              <span className="font-mono font-bold">{formatInvoiceCurrency(subtotal)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300">Delivery Charge</span>
              <input
                type="number"
                min="0"
                value={deliveryCharge}
                onChange={(e) => setDeliveryCharge(e.target.value)}
                className="w-24 px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-right font-mono font-bold text-white"
              />
            </div>
            <div className="flex justify-between">
              <span className="text-slate-300">GST (18%)</span>
              <span className="font-mono font-bold">{formatInvoiceCurrency(taxAmount)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-700 text-sm font-black text-amber-400">
              <span>Grand Total</span>
              <span className="font-mono">{formatInvoiceCurrency(grandTotal)}</span>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={sendEmailAfter}
              onChange={(e) => setSendEmailAfter(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Automatically email official Quotation PDF to customer</span>
          </label>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={submitting}
            className="w-full font-black flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            <span>Generate Quotation{sendEmailAfter ? ' & Send Email' : ''}</span>
          </Button>
        </form>
      </div>

      {/* Preview Modal for Newly Created Quotation */}
      {createdQuotation &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[200] bg-slate-950/80 backdrop-blur-sm flex items-start justify-center pt-4 pb-4 px-2 sm:px-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">
              <div className="bg-slate-900 text-white px-5 py-3 flex items-center justify-between shrink-0 print:hidden">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <span className="font-black text-sm uppercase tracking-wider">
                    Quotation {createdQuotation.quotationNumber}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCreatedQuotation(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto bg-white">
                <BalumuniInvoice
                  data={createdQuotation}
                  mode="quotation"
                  onClose={() => setCreatedQuotation(null)}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default AdminManualQuotationPage;
