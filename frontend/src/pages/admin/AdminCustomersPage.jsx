import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Search,
  CheckCircle,
  XCircle,
  Eye,
  ShieldAlert,
  Tag,
  Percent,
  Edit3,
  User,
  Building2,
  Phone,
  Mail,
  MapPin,
  Calendar,
  CreditCard,
  Package,
  FileSpreadsheet,
  Check,
  X,
  Sliders,
  DollarSign,
  ArrowRight,
  TrendingDown,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { adminService } from '../../services/adminService';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Spinner } from '../../components/common/Spinner';
import { Pagination } from '../../components/common/Pagination';
import { formatDate, formatCurrency, formatDateTime } from '../../utils/formatters';
import { showSuccessAlert, showErrorAlert, showToast } from '../../utils/alerts';
import { getProductImageUrl } from '../../utils/productImages';

const DEFAULT_DISCOUNT_CATEGORIES = [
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

export const AdminCustomersPage = () => {
  // Tabs: 'directory' | 'pricing_rates' (Requirement 13)
  const [activeTab, setActiveTab] = useState('directory');

  const [customers, setCustomers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [customerFilter, setCustomerFilter] = useState('all'); // 'all' | 'new' | 'existing'

  // Edit Customer Details Modal
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [editProfileSaving, setEditProfileSaving] = useState(false);
  const [editProfileForm, setEditProfileForm] = useState({
    _id: '',
    name: '',
    companyName: '',
    gstin: '',
    email: '',
    phone: '',
    street: '',
    city: '',
    state: 'Tamil Nadu',
    postalCode: '',
    country: 'India',
    deliveryAddress: '',
    transportDetails: '',
    customerType: 'existing', // 'new' | 'existing'
    customDiscountPercentage: 0,
    notes: '',
    categoryDiscounts: [],
  });
  const [newDiscountCategory, setNewDiscountCategory] = useState('PIX');
  const [newDiscountPercent, setNewDiscountPercent] = useState('');

  const allAvailableCategories = useMemo(() => {
    const seen = new Set();
    const list = [];
    const add = (label) => {
      const cleaned = String(label || '').trim();
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(cleaned);
      }
    };
    DEFAULT_DISCOUNT_CATEGORIES.forEach(add);
    (categories || []).forEach((c) => add(c.name));
    return list;
  }, [categories]);

  // 10 Rows Per Page Pagination
  const [directoryPage, setDirectoryPage] = useState(1);
  const [ratesPage, setRatesPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const paginatedDirectory = useMemo(() => {
    const start = (directoryPage - 1) * ITEMS_PER_PAGE;
    return customers.slice(start, start + ITEMS_PER_PAGE);
  }, [customers, directoryPage]);

  const paginatedRates = useMemo(() => {
    const start = (ratesPage - 1) * ITEMS_PER_PAGE;
    return customers.slice(start, start + ITEMS_PER_PAGE);
  }, [customers, ratesPage]);

  // Customer Directory Details Modal
  const [selectedCustomerDetail, setSelectedCustomerDetail] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [detailModalLoading, setDetailModalLoading] = useState(false);

  // Assigned Pricing Rates Modal
  const [selectedPricingCustomer, setSelectedPricingCustomer] = useState(null);
  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState('existing_standard');
  const [customMarkup, setCustomMarkup] = useState(0);
  const [customDiscount, setCustomDiscount] = useState(0);
  const [pricingSaving, setPricingSaving] = useState(false);

  // Fetch Customers
  const fetchCustomers = async (overrideFilter = customerFilter) => {
    setLoading(true);
    try {
      const res = await adminService.getAllCustomers({
        search: search.trim() || undefined,
        customerFilter: overrideFilter !== 'all' ? overrideFilter : undefined,
        limit: 500,
      });
      if (res.success) {
        setCustomers(res.data || []);
      }
    } catch (err) {
      console.error('[Customers Error]', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Categories to display category-based assigned pricing rates
  const fetchCategories = async () => {
    try {
      const res = await api.get('/categories');
      if (res.data?.success) {
        setCategories(res.data.data || []);
      }
    } catch (err) {
      console.warn('[Categories Fetch Error]', err);
    }
  };

  useEffect(() => {
    fetchCustomers(customerFilter);
    setDirectoryPage(1);
    setRatesPage(1);
  }, [customerFilter]);

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleOpenEditCustomer = (c) => {
    const derivedType =
      c.isNewUser || c.pricingTier === 'new_user' ? 'new' : 'existing';
    setEditProfileForm({
      _id: c._id,
      name: c.name || '',
      companyName: c.companyName || '',
      gstin: c.gstin || '',
      email: c.email || '',
      phone: c.phone || '',
      street: c.address?.street || '',
      city: c.address?.city || '',
      state: c.address?.state || 'Tamil Nadu',
      postalCode: c.address?.postalCode || '',
      country: c.address?.country || 'India',
      deliveryAddress: c.deliveryAddress || '',
      transportDetails: c.transportDetails || '',
      customerType: derivedType,
      customDiscountPercentage: Number(c.customDiscountPercentage) || 0,
      notes: c.notes || '',
      categoryDiscounts: Array.isArray(c.categoryDiscounts)
        ? c.categoryDiscounts.map((d) => ({ category: d.category, discountPercentage: Number(d.discountPercentage) || 0 }))
        : [],
    });
    setNewDiscountCategory(allAvailableCategories[0] || 'PIX');
    setNewDiscountPercent('');
    setIsEditProfileOpen(true);
  };

  const handleAddOrUpdateCategoryDiscount = () => {
    const cat = String(newDiscountCategory || '').trim();
    const pct = Number(newDiscountPercent);
    if (!cat) {
      showErrorAlert('Validation Error', 'Please select a product category.');
      return;
    }
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      showErrorAlert('Validation Error', 'Discount percentage must be between 0 and 100.');
      return;
    }
    setEditProfileForm((prev) => {
      const list = Array.isArray(prev.categoryDiscounts) ? [...prev.categoryDiscounts] : [];
      const idx = list.findIndex((item) => item.category.toLowerCase() === cat.toLowerCase());
      if (idx >= 0) {
        list[idx] = { category: cat, discountPercentage: pct };
      } else {
        list.push({ category: cat, discountPercentage: pct });
      }
      return { ...prev, categoryDiscounts: list };
    });
    setNewDiscountPercent('');
  };

  const handleRemoveCategoryDiscount = (catToRemove) => {
    setEditProfileForm((prev) => ({
      ...prev,
      categoryDiscounts: (prev.categoryDiscounts || []).filter(
        (item) => item.category.toLowerCase() !== catToRemove.toLowerCase()
      ),
    }));
  };

  const handleSaveEditCustomer = async (e) => {
    e.preventDefault();
    if (!editProfileForm.name.trim()) {
      showErrorAlert('Validation Error', 'Customer Name is required.');
      return;
    }
    setEditProfileSaving(true);
    try {
      const isNewUser = editProfileForm.customerType === 'new';
      await adminService.updateCustomerProfile(editProfileForm._id, {
        name: editProfileForm.name.trim(),
        companyName: editProfileForm.companyName.trim(),
        gstin: editProfileForm.gstin.trim().toUpperCase(),
        email: editProfileForm.email.trim(),
        phone: editProfileForm.phone.trim(),
        address: {
          street: editProfileForm.street.trim(),
          city: editProfileForm.city.trim(),
          state: editProfileForm.state.trim(),
          postalCode: editProfileForm.postalCode.trim(),
          country: editProfileForm.country.trim() || 'India',
        },
        deliveryAddress: editProfileForm.deliveryAddress.trim(),
        transportDetails: editProfileForm.transportDetails.trim(),
        notes: editProfileForm.notes.trim(),
        isNewUser,
        isNonDiscount: false,
        customDiscountPercentage: Math.max(0, Math.min(100, Number(editProfileForm.customDiscountPercentage) || 0)),
        pricingTier: isNewUser ? 'new_user' : 'existing_standard',
        categoryDiscounts: editProfileForm.categoryDiscounts || [],
      });
      showSuccessAlert(
        'Customer Updated',
        'Customer details, category-wise discounts, and Existing/New Customer status have been saved and synced across the application.'
      );
      setIsEditProfileOpen(false);
      fetchCustomers(customerFilter);
    } catch (err) {
      showErrorAlert('Update Failed', err.response?.data?.message || err.message);
    } finally {
      setEditProfileSaving(false);
    }
  };

  // Toggle Account Active / Deactivated
  const handleToggleStatus = async (customer) => {
    try {
      const res = await adminService.toggleCustomerStatus(customer._id);
      if (res.success) {
        showToast(`Customer account ${res.data.isActive ? 'activated' : 'deactivated'}`);
        fetchCustomers();
      }
    } catch (err) {
      showErrorAlert('Error', err.message);
    }
  };

  // Quick Toggle User Status: Existing vs New User
  const handleToggleUserType = async (customer) => {
    try {
      const willBeNewUser = !Boolean(customer.isNewUser);
      await api.patch(`/users/customers/${customer._id}/rate`, {
        isNewUser: willBeNewUser,
        pricingTier: willBeNewUser ? 'new_user' : 'existing_standard',
      });
      showToast(`${customer.name} marked as ${willBeNewUser ? 'New User' : 'Existing User'}`);
      fetchCustomers();
    } catch (err) {
      showErrorAlert('Error', err.message);
    }
  };

  // Open Full Customer Directory Details Modal (Requirement 13)
  const handleViewCustomerDirectory = async (customer) => {
    setIsDetailModalOpen(true);
    setDetailModalLoading(true);
    try {
      const res = await adminService.getCustomerDetails(customer._id);
      if (res.success) {
        setSelectedCustomerDetail(res.data);
      }
    } catch (err) {
      showErrorAlert('Error', err.message);
    } finally {
      setDetailModalLoading(false);
    }
  };

  // Open Assigned Pricing Rates Modal (Requirement 13)
  const handleOpenPricingRates = (customer) => {
    setSelectedPricingCustomer(customer);
    const isNew = Boolean(customer.isNewUser || customer.pricingTier === 'new_user');
    setSelectedTier(isNew ? 'new_user' : 'existing_standard');
    setCustomMarkup(isNew ? (customer.markupPercentage ?? 5) : 0);
    setCustomDiscount(customer.customDiscountPercentage || 0);
    setIsPricingModalOpen(true);
  };

  // Save Assigned Pricing Rates
  const handleSavePricingRates = async (e) => {
    e.preventDefault();
    setPricingSaving(true);
    try {
      const isNewUser = selectedTier === 'new_user';
      const markupPercentage = isNewUser ? Number(customMarkup) || 5 : 0;
      const customDiscountPercentage = Number(customDiscount) || 0;

      await api.patch(`/users/customers/${selectedPricingCustomer._id}/rate`, {
        isNewUser,
        pricingTier: selectedTier,
        markupPercentage,
        customDiscountPercentage,
      });

      showSuccessAlert(
        'Assigned Pricing Rate Updated!',
        `Assigned ${isNewUser ? 'New User (Guest Offer)' : 'Existing User (Account Offer)'} with ${
          customDiscountPercentage > 0 ? `${customDiscountPercentage}% Custom Discount` : 'Category Default Rates'
        } to ${selectedPricingCustomer.name}.`
      );
      setIsPricingModalOpen(false);
      fetchCustomers();
    } catch (err) {
      showErrorAlert('Update Failed', err.message);
    } finally {
      setPricingSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Banner with Uppercase Headings (Requirement 14) */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-primary bg-blue-50 px-2 py-0.5 rounded border border-blue-200 inline-block">
            BALUMUNI AND ASSOCIATES • CLIENT ACCOUNTS & PRICING
          </span>
          <h2 className="text-xl font-black text-navy uppercase tracking-wide mt-1 flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            <span>CUSTOMER DIRECTORY & ASSIGNED PRICING RATES</span>
          </h2>
          <p className="text-xs text-secondaryText mt-1">
            Browse complete customer profiles, manage wholesale pricing tiers, and configure assigned percentage rates per customer.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-72">
          <input
            type="text"
            placeholder="Search name, email, phone, city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchCustomers()}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:outline-none"
          />
          <Button variant="secondary" size="sm" onClick={fetchCustomers}>
            Search
          </Button>
        </div>
      </div>

      {/* Filters: All | New Customer | Existing Customer */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'all', label: 'All' },
            { key: 'new', label: 'New Customer' },
            { key: 'existing', label: 'Existing Customer' },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setCustomerFilter(f.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border ${
                customerFilter === f.key
                  ? 'bg-primary text-white border-primary shadow-sm'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:text-primary'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-bold text-slate-500">
          Showing {customers.length} record{customers.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Tabs: Customer Directory vs Assigned Pricing Rates (Requirement 13) */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className={`px-5 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer uppercase tracking-wider ${
            activeTab === 'directory'
              ? 'bg-navy text-white shadow-md'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>CUSTOMER DIRECTORY ({customers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pricing_rates')}
          className={`px-5 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer uppercase tracking-wider ${
            activeTab === 'pricing_rates'
              ? 'bg-navy text-white shadow-md'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Tag className="w-4 h-4 text-amber-400" />
          <span>ASSIGNED PRICING RATES</span>
        </button>
      </div>

      {/* TAB 1: CUSTOMER DIRECTORY (Requirement 13) */}
      {activeTab === 'directory' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-black text-navy uppercase tracking-wider">
              Registered Clients & Customer Directory
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Click any customer row to inspect complete customer profile & order history.
            </span>
          </div>

          {loading ? (
            <div className="py-20 flex justify-center">
              <Spinner size="lg" />
            </div>
          ) : customers.length > 0 ? (
            <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/60 text-navy font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3.5 px-4">Customer Name</th>
                    <th className="py-3.5 px-4">GST Number</th>
                    <th className="py-3.5 px-4">Address</th>
                    <th className="py-3.5 px-4">Delivery Address</th>
                    <th className="py-3.5 px-4">Transport</th>
                    <th className="py-3.5 px-4">Quotations</th>
                    <th className="py-3.5 px-4 text-center">Discount %</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedDirectory.map((c) => {
                    const formattedAddress = [
                      c.address?.street,
                      c.address?.city,
                      c.address?.state,
                      c.address?.postalCode,
                    ]
                      .filter(Boolean)
                      .join(', ');
                    const isNewCustomer = Boolean(c.isNewUser || c.pricingTier === 'new_user');
                    const badgeLabel = isNewCustomer ? 'New Customer' : 'Existing Customer';
                    const badgeCls = isNewCustomer
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200';
                    const overallDisc = Number(c.customDiscountPercentage) || 0;
                    return (
                      <tr
                        key={c._id}
                        className="hover:bg-blue-50/40 transition-colors"
                      >
                        {/* 1. Customer Name */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-blue-100 text-primary border border-blue-200 flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                              <User className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="font-bold text-darkText text-sm">{c.name}</p>
                                <button
                                  type="button"
                                  onClick={() => handleToggleUserType(c)}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase border cursor-pointer hover:opacity-80 transition-opacity ${badgeCls}`}
                                  title="Click to switch between New Customer and Existing Customer (syncs across entire app)"
                                >
                                  {badgeLabel}
                                </button>
                              </div>
                              <p className="text-[11px] text-secondaryText">
                                {c.companyName ? `${c.companyName} • ` : ''}
                                {c.email && !String(c.email).toLowerCase().endsWith('@balumuni-client.com') ? (
                                  <a
                                    href={`mailto:${c.email}`}
                                    className="text-primary hover:underline font-medium"
                                    title={`Send email to ${c.email}`}
                                  >
                                    {c.email}
                                  </a>
                                ) : c.email ? (
                                  <span className="italic text-slate-400">Phone-only customer</span>
                                ) : null}
                              </p>
                              {c.phone && <p className="text-[10px] font-mono text-slate-500">{c.phone}</p>}
                            </div>
                          </div>
                        </td>

                        {/* 2. GST Number */}
                        <td className="py-3.5 px-4 font-mono font-bold text-navy whitespace-nowrap">
                          {c.gstin || '—'}
                        </td>

                        {/* 3. Address */}
                        <td className="py-3.5 px-4 text-slate-700 max-w-[220px]">
                          {formattedAddress || 'Not provided'}
                        </td>

                        {/* 4. Delivery Address */}
                        <td className="py-3.5 px-4 text-slate-700 max-w-[220px]">
                          {c.deliveryAddress || formattedAddress || 'Not provided'}
                        </td>

                        {/* 5. Transport */}
                        <td className="py-3.5 px-4 text-slate-700 font-semibold">
                          <div>{c.transportDetails || '—'}</div>
                        </td>

                        {/* 6. Quotations Summary */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {c.quotationCount > 0 && c.latestQuotation ? (
                            <button
                              type="button"
                              onClick={() => handleViewCustomerDirectory(c)}
                              className="text-left group cursor-pointer space-y-0.5"
                              title="Click to inspect all quotations for this customer"
                            >
                              <div className="flex items-center gap-1.5">
                                <span className="px-1.5 py-0.5 rounded bg-blue-50 text-primary border border-blue-200 font-mono text-[10px] font-black group-hover:bg-primary group-hover:text-white transition-colors">
                                  {c.latestQuotation.quotationNumber}
                                </span>
                                <span className="text-[10px] font-bold text-slate-500">
                                  ({c.quotationCount})
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px]">
                                <span className="font-mono font-bold text-navy">
                                  {formatCurrency(c.latestQuotation.totalAmount || 0)}
                                </span>
                                <span
                                  className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase ${
                                    c.latestQuotation.status === 'approved'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : c.latestQuotation.status === 'rejected'
                                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                                  }`}
                                >
                                  {c.latestQuotation.status || 'new'}
                                </span>
                              </div>
                            </button>
                          ) : (
                            <span className="text-slate-400 text-[11px]">—</span>
                          )}
                        </td>

                        {/* 7. Discount % Column */}
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <span
                              className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-black border ${
                                overallDisc > 0
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {overallDisc > 0 ? `${overallDisc}% OFF` : 'Default'}
                            </span>
                            {Array.isArray(c.categoryDiscounts) && c.categoryDiscounts.length > 0 && (
                              <div className="flex flex-wrap justify-center gap-1">
                                {c.categoryDiscounts.map((cd) => (
                                  <span
                                    key={cd.category}
                                    className="px-1.5 py-0.5 rounded bg-blue-50 text-primary border border-blue-200 font-mono text-[9px] font-black"
                                  >
                                    {cd.category}: {cd.discountPercentage}%
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Actions: Edit, View */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEditCustomer(c)}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs transition-all inline-flex items-center gap-1 cursor-pointer"
                              title="Edit Customer Details"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleViewCustomerDirectory(c)}
                              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-primary hover:text-white text-navy font-bold text-xs transition-all inline-flex items-center gap-1 cursor-pointer"
                              title="View Complete Customer Profile"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Customers 10 Rows Per Page Pagination */}
            <Pagination
              currentPage={directoryPage}
              totalPages={Math.ceil(customers.length / ITEMS_PER_PAGE)}
              totalItems={customers.length}
              itemsPerPage={ITEMS_PER_PAGE}
              onPageChange={(p) => setDirectoryPage(p)}
              itemName="customers"
            />
          </>
          ) : (
            <div className="py-16 text-center text-xs text-secondaryText">No customers found.</div>
          )}
        </div>
      )}

      {/* TAB 2: ASSIGNED PRICING RATES (Requirement 13) */}
      {activeTab === 'pricing_rates' && (
        <div className="space-y-4">
          <div className="bg-amber-50/70 border border-amber-200 p-4 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div>
              <h3 className="text-sm font-black text-amber-950 uppercase tracking-wide">
                Assigned Wholesale Pricing Rates Directory
              </h3>
              <p className="text-amber-800 mt-0.5">
                Displays the configured discount percentage and markup assigned to every customer. Click "Edit Rate" to customize pricing overrides.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-xl bg-white border border-amber-300 font-bold text-amber-900 text-xs">
                Default Belts Rate: <strong>48% OFF</strong>
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-white border border-amber-300 font-bold text-amber-900 text-xs">
                Bearings: <strong>48% OFF</strong>
              </span>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
            {loading ? (
              <div className="py-20 flex justify-center">
                <Spinner size="lg" />
              </div>
            ) : customers.length > 0 ? (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-navy font-bold uppercase tracking-wider text-[11px]">
                        <th className="py-3.5 px-4">CUSTOMER & COMPANY</th>
                        <th className="py-3.5 px-4 text-center">PRICING CLASSIFICATION</th>
                        <th className="py-3.5 px-4 text-center">BASE MARKUP (%)</th>
                        <th className="py-3.5 px-4 text-center">CUSTOM DISCOUNT (%)</th>
                        <th className="py-3.5 px-4">EFFECTIVE CATEGORY RATES</th>
                        <th className="py-3.5 px-4 text-right">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedRates.map((c) => {
                      const isNew = Boolean(c.isNewUser || c.pricingTier === 'new_user');
                      const markup = isNew ? (c.markupPercentage ?? 5) : 0;
                      const customDisc = c.customDiscountPercentage || 0;

                      return (
                        <tr
                          key={c._id}
                          onClick={() => handleOpenPricingRates(c)}
                          className="hover:bg-amber-50/30 transition-colors cursor-pointer"
                        >
                          {/* Customer & Company */}
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-darkText text-sm">{c.name}</p>
                            <p className="text-[11px] text-secondaryText">
                              {c.companyName ? `${c.companyName} • ` : ''}{c.phone}
                            </p>
                          </td>

                          {/* Pricing Classification */}
                          <td className="py-3.5 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => handleToggleUserType(c)}
                              className={`px-3 py-1 rounded-full text-xs font-black border transition-smooth cursor-pointer ${
                                isNew
                                  ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                                  : 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
                              }`}
                            >
                              {isNew ? 'New User (Guest Offer)' : 'Existing User (Account Offer)'}
                            </button>
                          </td>

                          {/* Base Markup % */}
                          <td className="py-3.5 px-4 text-center font-mono font-bold">
                            {markup > 0 ? (
                              <span className="text-rose-600 font-black">+{markup}% Markup</span>
                            ) : (
                              <span className="text-slate-500">0% (Direct Factory)</span>
                            )}
                          </td>

                          {/* Custom Discount % */}
                          <td className="py-3.5 px-4 text-center font-mono font-bold">
                            {customDisc > 0 ? (
                              <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-900 border border-blue-200 font-black text-xs">
                                {customDisc}% OFF (Custom)
                              </span>
                            ) : (
                              <span className="text-slate-400">Category Default</span>
                            )}
                          </td>

                          {/* Effective Category Rates */}
                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap gap-1">
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                                PIX: {customDisc > 0 ? `${customDisc}%` : '48%'}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                                NBC: {customDisc > 0 ? `${customDisc}%` : '48%'}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                                SKF: {customDisc > 0 ? `${customDisc}%` : '10%'}
                              </span>
                            </div>
                          </td>

                          {/* Action */}
                          <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => handleOpenPricingRates(c)}
                              className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-xs transition-all flex items-center gap-1 ml-auto cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit Pricing Rate</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pricing Rates 10 Rows Per Page Pagination */}
              <Pagination
                currentPage={ratesPage}
                totalPages={Math.ceil(customers.length / ITEMS_PER_PAGE)}
                totalItems={customers.length}
                itemsPerPage={ITEMS_PER_PAGE}
                onPageChange={(p) => setRatesPage(p)}
                itemName="customers"
              />
            </>
            ) : (
              <div className="py-16 text-center text-xs text-secondaryText">No customers found.</div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 1: CUSTOMER DIRECTORY FULL DETAILS MODAL (Requirement 13) */}
      <Modal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        title="CUSTOMER DIRECTORY — COMPLETE PROFILE & DETAILS"
        maxWidth="max-w-3xl"
      >
        {detailModalLoading ? (
          <div className="py-16 flex justify-center">
            <Spinner size="lg" />
          </div>
        ) : selectedCustomerDetail ? (
          <div className="space-y-5 text-xs text-darkText">
            {/* Header Profile Card */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 bg-gradient-to-r from-slate-50 to-blue-50/50 rounded-2xl border border-slate-200">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-primary text-white flex items-center justify-center font-bold text-xl shadow-md shrink-0">
                  {selectedCustomerDetail.user?.name?.charAt(0) || 'C'}
                </div>
                <div>
                  <h3 className="text-lg font-black text-navy uppercase">
                    {selectedCustomerDetail.user?.name}
                  </h3>
                  <p className="text-slate-600 font-medium">
                    {selectedCustomerDetail.user?.companyName ? `${selectedCustomerDetail.user.companyName} • ` : ''}
                    {selectedCustomerDetail.user?.email && !String(selectedCustomerDetail.user.email).toLowerCase().endsWith('@balumuni-client.com') ? (
                      <a
                        href={`mailto:${selectedCustomerDetail.user.email}`}
                        className="text-primary hover:underline font-semibold"
                      >
                        {selectedCustomerDetail.user.email}
                      </a>
                    ) : selectedCustomerDetail.user?.email ? (
                      <span className="italic text-slate-400">Phone-only customer</span>
                    ) : null}
                  </p>
                  <p className="text-primary font-mono font-bold mt-0.5">
                    {selectedCustomerDetail.user?.phone || 'No phone recorded'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:items-end gap-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Account Status</span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-black uppercase border ${
                  selectedCustomerDetail.user?.isActive ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-rose-50 text-rose-800 border-rose-300'
                }`}>
                  {selectedCustomerDetail.user?.isActive ? 'Active Client' : 'Deactivated'}
                </span>
                <span className="text-[10px] text-slate-400 mt-1">
                  Member Since: {formatDate(selectedCustomerDetail.user?.createdAt)}
                </span>
              </div>
            </div>

            {/* Organized Customer Information Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Company & Billing Information */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
                <span className="text-[11px] font-black text-navy uppercase tracking-wider block border-b border-slate-100 pb-1.5 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-primary" />
                  <span>Company & Tax Information</span>
                </span>
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Company Name:</span>
                    <span className="font-bold text-navy">{selectedCustomerDetail.user?.companyName || 'Individual / Prop.'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">GSTIN Number:</span>
                    <span className="font-mono font-bold text-navy">{selectedCustomerDetail.user?.gstin || 'Not Provided'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Industry / Trade:</span>
                    <span className="font-medium text-slate-700">{selectedCustomerDetail.user?.industry || 'Industrial Spares / Mills'}</span>
                  </div>
                </div>
              </div>

              {/* Delivery & Address Details */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
                <span className="text-[11px] font-black text-navy uppercase tracking-wider block border-b border-slate-100 pb-1.5 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-primary" />
                  <span>Delivery Address & Location</span>
                </span>
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Delivery City / Hub:</span>
                    <span className="font-bold text-navy">{selectedCustomerDetail.user?.address?.city || 'Madurai / Local Hub'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">State:</span>
                    <span className="font-bold text-navy">{selectedCustomerDetail.user?.address?.state || 'Tamil Nadu'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Street Address:</span>
                    <span className="font-medium text-slate-700 text-right max-w-[180px]">{selectedCustomerDetail.user?.address?.street || 'Factory premises'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Assigned Pricing Breakdown */}
            <div className="p-4 bg-amber-50/60 rounded-2xl border border-amber-200 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-black text-amber-950 uppercase tracking-wide block">
                  Assigned Pricing Rates for this Customer:
                </span>
                <p className="text-amber-800 text-xs mt-0.5">
                  Classification: <strong>{selectedCustomerDetail.user?.isNewUser ? 'New User (Guest Offer)' : 'Existing User (Account Offer)'}</strong>
                  {selectedCustomerDetail.user?.customDiscountPercentage > 0 && ` • Custom Discount: ${selectedCustomerDetail.user.customDiscountPercentage}%`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsDetailModalOpen(false);
                  handleOpenPricingRates(selectedCustomerDetail.user);
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-colors cursor-pointer"
              >
                Configure Pricing Rates
              </button>
            </div>

            {/* Quotation History */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-black text-navy uppercase tracking-wider text-xs flex items-center gap-1.5">
                  <FileSpreadsheet className="w-4 h-4 text-primary" />
                  <span>Quotation History ({selectedCustomerDetail.quotations?.length || 0})</span>
                </span>
                {selectedCustomerDetail.quotations?.length > 0 && (
                  <Link
                    to="/admin/quotations"
                    onClick={() => setIsDetailModalOpen(false)}
                    className="text-[11px] font-bold text-primary hover:underline inline-flex items-center gap-1"
                  >
                    <span>Manage in Quotations</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
              {selectedCustomerDetail.quotations?.length > 0 ? (
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {selectedCustomerDetail.quotations.map((q) => (
                    <div
                      key={q._id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-blue-50/40 border border-blue-200/80"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-black text-primary">
                            {q.quotationNumber || q.enquiryNumber || 'QUO'}
                          </span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase border ${
                              q.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : q.status === 'rejected'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {q.status || 'new'}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {formatDate(q.quotationDate || q.createdAt)}
                          </span>
                        </div>
                        <p className="text-[11px] text-darkText font-semibold truncate mt-0.5">
                          {q.partNumber || q.subject || `${q.items?.length || 0} Item(s)`}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono font-black text-navy">
                          {formatCurrency(q.totalAmount || q.approvedPrice || q.targetPrice || 0)}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {Array.isArray(q.items) && q.items.length > 0 ? `${q.items.length} item(s)` : `${q.quantity || 1} qty`}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 italic py-2">No quotations generated yet.</p>
              )}
            </div>

            {/* Order History */}
            <div className="space-y-2">
              <span className="font-black text-navy uppercase tracking-wider text-xs block">
                Booking / Order History ({selectedCustomerDetail.bookings?.length || 0})
              </span>
              {selectedCustomerDetail.bookings?.length > 0 ? (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {selectedCustomerDetail.bookings.map((b) => (
                    <div key={b._id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={getProductImageUrl(b.serviceSnapshot)}
                          alt=""
                          className="w-8 h-8 rounded-lg object-cover border shrink-0"
                        />
                        <div>
                          <p className="font-mono font-bold text-primary">#{b.bookingNumber}</p>
                          <p className="text-darkText font-semibold line-clamp-1">{b.serviceSnapshot?.name || 'Wholesale Spares'}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-black text-navy">{formatCurrency(b.totalAmount)}</p>
                        <span className="text-[10px] font-bold uppercase">{b.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 italic py-2">No bookings placed yet.</p>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsDetailModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* MODAL 2: ASSIGNED PRICING RATES CONFIGURATION MODAL (Requirement 13) */}
      <Modal
        isOpen={isPricingModalOpen}
        onClose={() => setIsPricingModalOpen(false)}
        title={`ASSIGNED PRICING RATES: ${selectedPricingCustomer?.name?.toUpperCase()}`}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSavePricingRates} className="space-y-4 text-xs">
          {/* Customer Profile Summary */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
            <div className="flex justify-between items-start">
              <div>
                <h4 className="font-black text-navy text-sm">{selectedPricingCustomer?.name}</h4>
                <p className="text-slate-600 font-medium">{selectedPricingCustomer?.companyName || 'Individual Customer'} • {selectedPricingCustomer?.phone}</p>
              </div>
              <span className="text-xs font-mono font-bold bg-white px-2 py-0.5 rounded border border-slate-300">
                {selectedPricingCustomer?.email}
              </span>
            </div>
          </div>

          {/* Pricing Classification Selector */}
          <div className="space-y-1.5">
            <label className="block font-bold text-slate-700 uppercase tracking-wider text-[11px]">
              Customer Wholesale Pricing Classification *
            </label>
            <select
              value={selectedTier}
              onChange={(e) => setSelectedTier(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl font-bold bg-white text-navy"
            >
              <option value="existing_standard">
                Existing User (Account Created — Standard Factory Rate, 0% Markup)
              </option>
              <option value="new_user">
                New User (Guest Rate — 5% New User Markup Applied)
              </option>
            </select>
          </div>

          {/* Markup % Configuration (if new user) */}
          {selectedTier === 'new_user' && (
            <div className="space-y-1 p-3 bg-amber-50 rounded-xl border border-amber-200">
              <label className="block font-bold text-amber-950">
                New User Markup Percentage (%)
              </label>
              <input
                type="number"
                min="0"
                max="50"
                step="0.5"
                value={customMarkup}
                onChange={(e) => setCustomMarkup(e.target.value)}
                className="w-full px-3 py-2 border border-amber-300 rounded-xl font-bold font-mono bg-white text-navy"
              />
              <p className="text-[10px] text-amber-800">
                Default for new unregistered users is 5%.
              </p>
            </div>
          )}

          {/* Custom Discount Override */}
          <div className="space-y-1">
            <label className="block font-bold text-slate-700">
              Custom Assigned Discount Percentage (%) <span className="font-normal text-slate-400">(Optional Override)</span>
            </label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={customDiscount}
              onChange={(e) => setCustomDiscount(e.target.value)}
              placeholder="0 (uses default category wholesale rates)"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-xl font-bold font-mono bg-white text-navy"
            />
            <p className="text-[10px] text-slate-500">
              Set to 0 to use standard category percentage rates. Enter a specific value (e.g. 50) to give this client a uniform custom rate across all catalogs.
            </p>
          </div>

          {/* Live Category Rates Preview Table */}
          <div className="space-y-1.5 pt-1">
            <span className="font-bold text-slate-700 block uppercase tracking-wider text-[10px]">
              Assigned Category Discount Preview
            </span>
            <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-100 text-slate-600 font-bold text-[10px] uppercase">
                  <tr>
                    <th className="py-2 px-3">Product Category</th>
                    <th className="py-2 px-3 text-center">Category Default</th>
                    <th className="py-2 px-3 text-right">Assigned to this Customer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2 px-3 font-medium">PIX Industrial V-Belts</td>
                    <td className="py-2 px-3 text-center font-mono">48% OFF</td>
                    <td className="py-2 px-3 text-right font-mono font-black text-emerald-700">
                      {customDiscount > 0 ? `${customDiscount}% OFF` : '48% OFF'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-medium">NBC / Timken Bearings</td>
                    <td className="py-2 px-3 text-center font-mono">48% OFF</td>
                    <td className="py-2 px-3 text-right font-mono font-black text-emerald-700">
                      {customDiscount > 0 ? `${customDiscount}% OFF` : '48% OFF'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-medium">SKF Explorer Bearings</td>
                    <td className="py-2 px-3 text-center font-mono">10% OFF</td>
                    <td className="py-2 px-3 text-right font-mono font-black text-emerald-700">
                      {customDiscount > 0 ? `${customDiscount}% OFF` : '10% OFF'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-medium">Fenner Pulleys & Bushes</td>
                    <td className="py-2 px-3 text-center font-mono">25% OFF</td>
                    <td className="py-2 px-3 text-right font-mono font-black text-emerald-700">
                      {customDiscount > 0 ? `${customDiscount}% OFF` : '25% OFF'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsPricingModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="accent"
              size="sm"
              isLoading={pricingSaving}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black shadow-md"
            >
              Save Assigned Pricing Rate
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 3: EDIT CUSTOMER DIRECTORY DETAILS */}
      <Modal
        isOpen={isEditProfileOpen}
        onClose={() => setIsEditProfileOpen(false)}
        title="EDIT CUSTOMER DETAILS"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveEditCustomer} className="space-y-4 text-xs text-darkText">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Customer Name *</span>
              <input
                required
                value={editProfileForm.name}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Company Name</span>
              <input
                value={editProfileForm.companyName}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, companyName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">GST Number</span>
              <input
                value={editProfileForm.gstin}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, gstin: e.target.value.toUpperCase() })}
                placeholder="33AAAAA0000A1Z5"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Customer Category</span>
              <select
                value={editProfileForm.customerType}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, customerType: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold bg-white"
              >
                <option value="new">New Customer</option>
                <option value="existing">Existing Customer</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Assigned Discount (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={editProfileForm.customDiscountPercentage}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, customDiscountPercentage: e.target.value })}
                placeholder="e.g. 48"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Email Address *</span>
              <input
                type="email"
                required
                value={editProfileForm.email}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Mobile Number</span>
              <input
                value={editProfileForm.phone}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, phone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 sm:col-span-2">
              <span className="font-bold text-slate-700">Billing / Street Address</span>
              <input
                value={editProfileForm.street}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, street: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">City</span>
              <input
                value={editProfileForm.city}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, city: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">State</span>
              <input
                value={editProfileForm.state}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, state: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Pincode</span>
              <input
                value={editProfileForm.postalCode}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, postalCode: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Country</span>
              <input
                value={editProfileForm.country}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, country: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="font-bold text-slate-700">Delivery Address</span>
              <textarea
                rows={2}
                value={editProfileForm.deliveryAddress}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, deliveryAddress: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="font-bold text-slate-700">Transport Details</span>
              <input
                value={editProfileForm.transportDetails}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, transportDetails: e.target.value })}
                placeholder="e.g. Delhivery / ABT Parcel / Self Pickup"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="font-bold text-slate-700">Notes</span>
              <textarea
                rows={2}
                value={editProfileForm.notes}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, notes: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </label>
          </div>

          {/* Category-Wise Discount Configuration */}
          <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-3">
            <div>
              <h4 className="font-black text-navy text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Percent className="w-4 h-4 text-primary" />
                <span>Category-Wise Customer Discount Configuration</span>
              </h4>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Select any product category and assign a specific discount percentage (%) for this customer. All pricing calculations automatically follow these assigned rates.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
              <label className="flex-1 space-y-1">
                <span className="font-bold text-slate-700 text-[11px]">Product Category</span>
                <select
                  value={newDiscountCategory}
                  onChange={(e) => setNewDiscountCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold text-navy"
                >
                  {allAvailableCategories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </label>

              <label className="w-full sm:w-36 space-y-1">
                <span className="font-bold text-slate-700 text-[11px]">Discount (%)</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={newDiscountPercent}
                  onChange={(e) => setNewDiscountPercent(e.target.value)}
                  placeholder="e.g. 50"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono font-bold text-navy"
                />
              </label>

              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleAddOrUpdateCategoryDiscount}
                className="shrink-0"
              >
                Add / Update %
              </Button>
            </div>

            {(editProfileForm.categoryDiscounts || []).length > 0 ? (
              <div className="border border-blue-200 rounded-xl overflow-hidden bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-blue-100/70 text-navy font-bold text-[10px] uppercase">
                    <tr>
                      <th className="py-2 px-3">Category</th>
                      <th className="py-2 px-3 text-center">Assigned Discount %</th>
                      <th className="py-2 px-3 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {editProfileForm.categoryDiscounts.map((item) => (
                      <tr key={item.category}>
                        <td className="py-2 px-3 font-bold text-navy">{item.category}</td>
                        <td className="py-2 px-3 text-center font-mono font-black text-emerald-700">
                          {item.discountPercentage}% OFF
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveCategoryDiscount(item.category)}
                            className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title={`Remove ${item.category} discount`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 italic">
                No category-specific overrides set yet — customer uses default catalog discount rates.
              </p>
            )}
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsEditProfileOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={editProfileSaving}>
              Save Customer Details
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
