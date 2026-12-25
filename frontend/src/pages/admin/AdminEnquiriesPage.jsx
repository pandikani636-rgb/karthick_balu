import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  MessageSquare,
  Search,
  Send,
  Trash2,
  Eye,
  Pencil,
  RefreshCw,
  Building2,
  Mail,
  Phone,
  MapPin,
  Clock,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import api from '../../services/api';
import { adminService } from '../../services/adminService';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Spinner } from '../../components/common/Spinner';
import { Pagination } from '../../components/common/Pagination';
import { formatDateTime, formatDate, getStatusBadgeClass } from '../../utils/formatters';
import { showSuccessAlert, showErrorAlert, showConfirmDialog } from '../../utils/alerts';

const ENQUIRY_TYPE_OPTIONS = [
  { value: 'general', label: 'General Enquiry' },
  { value: 'rfq', label: 'RFQ Quotation' },
  { value: 'bulk_order', label: 'Bulk Order' },
  { value: 'ticket_booking', label: 'Travel Booking' },
  { value: 'travel_booking', label: 'Travel Enquiry' },
];

const ENQUIRY_STATUS_OPTIONS = [
  { value: 'new', label: 'New' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'quoted', label: 'Quoted' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

const getTypeBadge = (type) => {
  switch (type) {
    case 'rfq':
      return {
        label: 'RFQ',
        className: 'bg-amber-100 text-amber-900 border-amber-300',
      };
    case 'bulk_order':
      return {
        label: 'Bulk Order',
        className: 'bg-orange-100 text-orange-900 border-orange-300',
      };
    case 'ticket_booking':
    case 'travel_booking':
      return {
        label: 'Travel Booking',
        className: 'bg-emerald-100 text-emerald-900 border-emerald-300',
      };
    default:
      return {
        label: 'General',
        className: 'bg-blue-50 text-blue-800 border-blue-200',
      };
  }
};

const createEditFormState = (enquiry) => ({
  name: enquiry?.name || '',
  email: enquiry?.email || '',
  phone: enquiry?.phone || '',
  companyName: enquiry?.companyName || '',
  gstin: enquiry?.gstin || '',
  deliveryLocation: enquiry?.deliveryLocation || '',
  enquiryType: enquiry?.enquiryType || 'general',
  subject: enquiry?.subject || '',
  brand: enquiry?.brand || '',
  partNumber: enquiry?.partNumber || '',
  quantity: enquiry?.quantity ?? 1,
  targetPrice: enquiry?.targetPrice ?? 0,
  message: enquiry?.message || '',
  status: enquiry?.status || 'new',
  internalNotes: enquiry?.internalNotes || '',
  replyMessage: '',
});

export const AdminEnquiriesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlCustomerType = searchParams.get('customerType') || '';
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [customerTypeFilter, setCustomerTypeFilter] = useState(urlCustomerType);
  const [approvingId, setApprovingId] = useState(null);
  const [page, setPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    setCustomerTypeFilter(searchParams.get('customerType') || '');
    setPage(1);
  }, [searchParams]);

  // View Modal State
  const [viewingEnquiry, setViewingEnquiry] = useState(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);

  // Edit / Reply Modal State
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [editForm, setEditForm] = useState(() => createEditFormState(null));
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const handledDeepLinkRef = useRef('');
  const inlinePanelRef = useRef(null);

  const fetchEnquiries = useCallback(
    async (overrideSearch) => {
      setLoading(true);
      const querySearch = overrideSearch !== undefined ? overrideSearch : search;
      try {
        const res = await adminService.getEnquiries({
          layer: 'enquiry',
          search: querySearch.trim() || undefined,
          status: statusFilter || undefined,
          type: typeFilter || undefined,
          customerType: customerTypeFilter || undefined,
          limit: 100,
        });
        if (res.success) {
          setEnquiries(res.data || []);
        }
      } catch (err) {
        console.error('[Enquiries Error]', err);
        showErrorAlert('Error', err.message || 'Failed to load enquiries.');
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter, typeFilter, customerTypeFilter]
  );

  useEffect(() => {
    fetchEnquiries();
  }, [statusFilter, typeFilter, customerTypeFilter]);

  const handleApproveEnquiry = async (enquiry) => {
    const confirmed = await showConfirmDialog(
      'Approve Enquiry & Generate Quotation?',
      `Approve enquiry from ${enquiry.name}? This will automatically generate a linked Quotation and send an email notification with the Enquiry Number and Quotation Number.`
    );
    if (!confirmed) return;

    setApprovingId(enquiry._id);
    try {
      const res = await api.patch(`/enquiries/${enquiry._id}/approve`, {
        approvedPrice: enquiry.totalAmount || enquiry.approvedPrice || enquiry.targetPrice || 0,
      });
      if (res.data?.success) {
        showSuccessAlert(
          res.data.alreadyApproved ? 'Already Approved' : 'Enquiry Approved!',
          res.data.message || 'Quotation generated and customer notified via email.'
        );
        fetchEnquiries();
        if (viewingEnquiry?._id === enquiry._id) {
          setViewingEnquiry(res.data.data);
        }
      }
    } catch (err) {
      showErrorAlert('Approval Failed', err.response?.data?.message || err.message);
    } finally {
      setApprovingId(null);
    }
  };

  const scrollToInlinePanel = () => {
    setTimeout(() => {
      inlinePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleOpenView = (enquiry) => {
    setViewingEnquiry(enquiry);
    setIsEditModalOpen(false);
    setIsViewModalOpen(true);
    scrollToInlinePanel();
  };

  const handleOpenEdit = (enquiry) => {
    setSelectedEnquiry(enquiry);
    setEditForm(createEditFormState(enquiry));
    setIsViewModalOpen(false);
    setIsEditModalOpen(true);
    scrollToInlinePanel();
  };

  // Support deep links from Dashboard: /admin/enquiries?view=<id> or ?edit=<id>
  useEffect(() => {
    if (loading || enquiries.length === 0) return;
    const viewId = searchParams.get('view');
    const editId = searchParams.get('edit');
    const key = viewId ? `view:${viewId}` : editId ? `edit:${editId}` : '';
    if (!key || handledDeepLinkRef.current === key) return;

    const targetId = viewId || editId;
    const match = enquiries.find((e) => e._id === targetId);
    if (!match) return;

    handledDeepLinkRef.current = key;
    if (viewId) {
      handleOpenView(match);
    } else if (editId) {
      handleOpenEdit(match);
    }
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('view');
    nextParams.delete('edit');
    setSearchParams(nextParams, { replace: true });
  }, [loading, enquiries, searchParams, setSearchParams]);

  const handleEditFieldChange = (e) => {
    const { name, value } = e.target;
    setEditForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveEnquiry = async (e) => {
    e.preventDefault();
    if (!selectedEnquiry) return;
    if (!editForm.name.trim() || !editForm.email.trim() || !editForm.subject.trim() || !editForm.message.trim()) {
      showErrorAlert('Missing Required Fields', 'Name, email, subject, and message are required.');
      return;
    }

    setModalLoading(true);
    try {
      const updatePayload = {
        name: editForm.name.trim(),
        email: editForm.email.trim(),
        phone: editForm.phone.trim(),
        companyName: editForm.companyName.trim(),
        gstin: editForm.gstin.trim(),
        deliveryLocation: editForm.deliveryLocation.trim(),
        enquiryType: editForm.enquiryType,
        subject: editForm.subject.trim(),
        brand: editForm.brand.trim(),
        partNumber: editForm.partNumber.trim(),
        quantity: Number(editForm.quantity) || 0,
        targetPrice: Number(editForm.targetPrice) || 0,
        message: editForm.message.trim(),
        status: editForm.status,
        internalNotes: editForm.internalNotes,
      };

      await adminService.updateEnquiry(selectedEnquiry._id, updatePayload);

      const trimmedReply = editForm.replyMessage.trim();
      if (trimmedReply) {
        await adminService.updateEnquiryStatus(selectedEnquiry._id, {
          status: editForm.status,
          internalNotes: editForm.internalNotes,
          replyMessage: trimmedReply,
        });
      }

      showSuccessAlert(
        'Enquiry Updated',
        trimmedReply
          ? 'Enquiry details saved and email reply dispatched to the customer.'
          : 'Enquiry details have been updated successfully.'
      );
      setIsEditModalOpen(false);
      setSelectedEnquiry(null);
      fetchEnquiries();
    } catch (err) {
      showErrorAlert('Update Failed', err.message || 'Could not update enquiry.');
    } finally {
      setModalLoading(false);
    }
  };

  const handleDelete = async (id, subject) => {
    const confirmed = await showConfirmDialog(`Delete enquiry "${subject}"?`, 'This cannot be undone.');
    if (!confirmed) return;

    try {
      await adminService.deleteEnquiry(id);
      showSuccessAlert('Deleted', 'Enquiry deleted.');
      fetchEnquiries();
    } catch (err) {
      showErrorAlert('Error', err.message);
    }
  };

  const paginatedEnquiries = enquiries.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-navy flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-primary" />
            <span>User Enquiries &amp; Leads</span>
          </h2>
          <p className="text-xs text-secondaryText mt-1">
            View, edit, update status, and reply to incoming enquiries submitted from the user side.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <select
            value={customerTypeFilter}
            onChange={(e) => {
              const val = e.target.value;
              setCustomerTypeFilter(val);
              const nextParams = new URLSearchParams(searchParams);
              if (val) nextParams.set('customerType', val);
              else nextParams.delete('customerType');
              setSearchParams(nextParams, { replace: true });
              setPage(1);
            }}
            className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-navy"
          >
            <option value="">All Customers</option>
            <option value="new">New Customer</option>
            <option value="existing">Existing Customer</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-navy"
          >
            <option value="">All Types</option>
            <option value="general">General Enquiries</option>
            <option value="rfq">RFQ &amp; Bulk Orders</option>
            <option value="bulk_order">Bulk Orders Only</option>
            <option value="ticket_booking">Travel Bookings</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold"
          >
            <option value="">All Statuses</option>
            {ENQUIRY_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              fetchEnquiries();
            }}
            className="flex items-center gap-1.5 w-full sm:w-auto"
          >
            <input
              type="text"
              placeholder="Search name, email, subject..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-52 px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs"
            />
            <Button type="submit" variant="secondary" size="sm" className="shrink-0">
              <Search className="w-3.5 h-3.5" />
            </Button>
          </form>

          <button
            type="button"
            onClick={() => fetchEnquiries()}
            className="p-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-600 cursor-pointer"
            title="Refresh enquiries"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Inline Customer Type Switcher Tabs directly inside the Enquiry Page */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
        {[
          { key: 'new', label: 'New Customer' },
          { key: 'existing', label: 'Existing Customer' },
          { key: '', label: 'All Enquiries' },
        ].map((tab) => {
          const isActive = customerTypeFilter === tab.key;
          return (
            <button
              key={tab.key || 'all'}
              type="button"
              onClick={() => {
                setCustomerTypeFilter(tab.key);
                const nextParams = new URLSearchParams(searchParams);
                if (tab.key) nextParams.set('customerType', tab.key);
                else nextParams.delete('customerType');
                setSearchParams(nextParams, { replace: true });
                setPage(1);
                setIsViewModalOpen(false);
                setIsEditModalOpen(false);
              }}
              className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border ${
                isActive
                  ? 'bg-primary text-white border-primary shadow-md'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:text-primary'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Enquiries Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 flex justify-center">
            <Spinner />
          </div>
        ) : enquiries.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[760px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-navy font-bold">
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Subject &amp; Details</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4">Submitted Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedEnquiries.map((enq) => {
                    const typeBadge = getTypeBadge(enq.enquiryType);
                    return (
                      <tr key={enq._id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-4 align-top">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-black text-navy text-sm leading-tight">
                              {enq.companyName || enq.name}
                            </p>
                            <span
                              className={`font-black text-[9px] px-1.5 py-0.5 rounded border uppercase ${typeBadge.className}`}
                            >
                              {typeBadge.label}
                            </span>
                            <span
                              className={`font-black text-[9px] px-1.5 py-0.5 rounded border uppercase ${
                                enq.customerType === 'existing'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-sky-50 text-sky-800 border-sky-200'
                              }`}
                            >
                              {enq.customerType === 'existing' ? 'Existing' : 'New'}
                            </span>
                          </div>
                          {enq.companyName && enq.name && (
                            <p className="text-xs font-semibold text-slate-600 mt-0.5 leading-tight">{enq.name}</p>
                          )}
                          {(enq.enquiryNumber || enq.quotationNumber) && (
                            <p className="text-[10px] font-mono font-bold text-primary mt-0.5">
                              {enq.enquiryNumber ? `Enq: ${enq.enquiryNumber}` : ''}
                              {enq.enquiryNumber && enq.quotationNumber ? ' • ' : ''}
                              {enq.quotationNumber ? `QT: ${enq.quotationNumber}` : ''}
                            </p>
                          )}
                          {enq.email ? (
                            <a
                              href={`mailto:${enq.email}`}
                              className="text-primary hover:underline font-medium block truncate max-w-[220px]"
                              title={`Send email to ${enq.email}`}
                            >
                              {enq.email}
                            </a>
                          ) : null}
                          {enq.phone && <p className="text-slate-400">{enq.phone}</p>}
                        </td>

                        <td className="py-3 px-4 align-top max-w-sm">
                          <p className="font-semibold text-navy line-clamp-1">{enq.subject}</p>
                          {enq.partNumber && (
                            <p className="text-[11px] font-mono font-bold text-emerald-700 mt-0.5">
                              Parts: {enq.partNumber} ({enq.quantity || 1} pcs)
                            </p>
                          )}
                          {enq.motorDetails && (
                            <p className="mt-1 inline-block text-[10px] font-semibold bg-indigo-50 text-indigo-900 border border-indigo-200 rounded px-1.5 py-0.5">
                              Motor: {[enq.motorDetails.type, enq.motorDetails.efficiency, enq.motorDetails.pole && `${enq.motorDetails.pole}P`, enq.motorDetails.rpm && `${enq.motorDetails.rpm}RPM`, enq.motorDetails.material, enq.motorDetails.ip, enq.motorDetails.frame, enq.motorDetails.frameLength].filter(Boolean).join(' • ')}
                            </p>
                          )}
                          <p className="text-secondaryText line-clamp-2 mt-0.5">{enq.message}</p>
                        </td>

                        <td className="py-3 px-4 text-center align-top">
                          <span
                            className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${getStatusBadgeClass(
                              enq.status
                            )}`}
                          >
                            {(enq.status || 'new').replace('_', ' ')}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-secondaryText whitespace-nowrap align-top">
                          {formatDate(enq.createdAt)}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap align-top">
                          <div className="flex items-center justify-end gap-1.5">
                            {enq.status !== 'approved' && (
                              <button
                                type="button"
                                disabled={approvingId === enq._id}
                                onClick={() => handleApproveEnquiry(enq)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-50"
                                title="Approve enquiry, auto-generate quotation & email customer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{approvingId === enq._id ? '...' : 'Approve'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenView(enq)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-primary border border-blue-200 font-bold text-[11px] transition-colors cursor-pointer"
                              title="View full enquiry details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(enq)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[11px] transition-colors cursor-pointer"
                              title="Edit enquiry & reply"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(enq._id, enq.subject)}
                              className="p-1.5 text-slate-400 hover:text-danger rounded-lg hover:bg-rose-50 cursor-pointer"
                              title="Delete enquiry"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <Pagination
              page={page}
              totalPages={Math.ceil(enquiries.length / ITEMS_PER_PAGE) || 1}
              totalItems={enquiries.length}
              onPageChange={setPage}
              itemName="enquiries"
            />
          </>
        ) : (
          <div className="py-16 text-center text-xs text-secondaryText">No enquiries found.</div>
        )}
      </div>

      {/* Scroll Anchor for Inline View/Edit Panel */}
      <div ref={inlinePanelRef} className="scroll-mt-24" />
      {/* Inline View Enquiry Details Panel (directly inside Enquiry page, no popup modal) */}
      {isViewModalOpen && viewingEnquiry && (() => {
        const typeBadge = getTypeBadge(viewingEnquiry.enquiryType);
        return (
          <div className="bg-white rounded-3xl border-2 border-primary/30 shadow-md p-6 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-black text-navy uppercase tracking-wide">
                Enquiry Details
              </h3>
              <button
                type="button"
                onClick={() => setIsViewModalOpen(false)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Close Panel
              </button>
            </div>
            <div className="space-y-4 text-xs text-darkText">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`font-black text-[10px] px-2.5 py-0.5 rounded-full border uppercase ${typeBadge.className}`}
                  >
                    {typeBadge.label}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${getStatusBadgeClass(
                      viewingEnquiry.status
                    )}`}
                  >
                    {(viewingEnquiry.status || 'new').replace('_', ' ')}
                  </span>
                  {viewingEnquiry.quotationNumber && (
                    <span className="font-mono text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                      #{viewingEnquiry.quotationNumber}
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] text-secondaryText">
                  <Clock className="w-3.5 h-3.5" />
                  {formatDateTime(viewingEnquiry.createdAt)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">Customer Contact</p>
                  <p className="font-black text-base text-navy leading-tight">
                    {viewingEnquiry.companyName || viewingEnquiry.name}
                  </p>
                  {viewingEnquiry.companyName && viewingEnquiry.name && (
                    <p className="font-semibold text-xs text-slate-600">{viewingEnquiry.name}</p>
                  )}
                  <p className="flex items-center gap-1.5 text-secondaryText">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <a href={`mailto:${viewingEnquiry.email}`} className="text-primary hover:underline font-medium">
                      {viewingEnquiry.email}
                    </a>
                  </p>
                  <p className="flex items-center gap-1.5 text-secondaryText">
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span>{viewingEnquiry.phone || 'Not provided'}</span>
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">Business &amp; Delivery</p>
                  <p className="flex items-center gap-1.5 font-semibold text-navy">
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{viewingEnquiry.companyName || 'Not provided'}</span>
                  </p>
                  <p className="text-secondaryText">
                    GSTIN: <span className="font-mono font-bold text-darkText">{viewingEnquiry.gstin || 'N/A'}</span>
                  </p>
                  <p className="flex items-center gap-1.5 text-secondaryText">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>{viewingEnquiry.deliveryLocation || 'Not provided'}</span>
                  </p>
                </div>
              </div>

              {viewingEnquiry.motorDetails && (
                <div className="p-3 bg-indigo-50/70 rounded-xl border border-indigo-200 space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-wider text-indigo-800">
                    Motor Specifications
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div><span className="text-[10px] text-indigo-600 block">Brand</span><strong>{viewingEnquiry.motorDetails.brand || '—'}</strong></div>
                    <div><span className="text-[10px] text-indigo-600 block">Type</span><strong>{viewingEnquiry.motorDetails.type || '—'}</strong></div>
                    <div><span className="text-[10px] text-indigo-600 block">Efficiency</span><strong>{viewingEnquiry.motorDetails.efficiency || '—'}</strong></div>
                    <div><span className="text-[10px] text-indigo-600 block">Pole</span><strong className="font-mono">{viewingEnquiry.motorDetails.pole || '—'}</strong></div>
                    <div><span className="text-[10px] text-indigo-600 block">RPM</span><strong className="font-mono">{viewingEnquiry.motorDetails.rpm || '—'}</strong></div>
                    <div><span className="text-[10px] text-indigo-600 block">Material</span><strong>{viewingEnquiry.motorDetails.material || '—'}</strong></div>
                    <div><span className="text-[10px] text-indigo-600 block">IP</span><strong className="font-mono">{viewingEnquiry.motorDetails.ip || '—'}</strong></div>
                    <div><span className="text-[10px] text-indigo-600 block">Frame / Length</span><strong>{viewingEnquiry.motorDetails.frame || '—'} / {viewingEnquiry.motorDetails.frameLength || '—'}</strong></div>
                  </div>
                </div>
              )}

              {(viewingEnquiry.brand || viewingEnquiry.partNumber || viewingEnquiry.targetPrice > 0) && (
                <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-emerald-700 block">Brand</span>
                    <span className="font-bold text-darkText">{viewingEnquiry.brand || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-emerald-700 block">Part Number</span>
                    <span className="font-mono font-bold text-darkText">{viewingEnquiry.partNumber || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-emerald-700 block">Quantity</span>
                    <span className="font-bold text-darkText">{viewingEnquiry.quantity || 1}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-emerald-700 block">Target Price</span>
                    <span className="font-bold text-darkText">₹{viewingEnquiry.targetPrice || 0}</span>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Subject</span>
                </p>
                <p className="font-bold text-sm text-navy bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                  {viewingEnquiry.subject}
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">Enquiry Message</p>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 whitespace-pre-wrap leading-relaxed text-darkText">
                  {viewingEnquiry.message}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200 space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wider text-amber-800">Internal Admin Note</p>
                  <p className="text-darkText whitespace-pre-wrap">
                    {viewingEnquiry.internalNotes || 'No internal note added yet.'}
                  </p>
                </div>

                <div className="p-3 bg-blue-50/70 rounded-xl border border-blue-200 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-blue-800">Last Reply Sent</p>
                    {viewingEnquiry.repliedAt && (
                      <span className="text-[10px] text-blue-600">{formatDateTime(viewingEnquiry.repliedAt)}</span>
                    )}
                  </div>
                  <p className="text-darkText whitespace-pre-wrap">
                    {viewingEnquiry.replyMessage || 'No reply sent yet.'}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t flex justify-end gap-2">
                {viewingEnquiry.status !== 'approved' && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => handleApproveEnquiry(viewingEnquiry)}
                    isLoading={approvingId === viewingEnquiry._id}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                    <span>Approve &amp; Generate Quotation</span>
                  </Button>
                )}
                <Button type="button" variant="secondary" onClick={() => setIsViewModalOpen(false)}>
                  Close
                </Button>
                <Button type="button" variant="primary" onClick={() => handleOpenEdit(viewingEnquiry)}>
                  <Pencil className="w-3.5 h-3.5 mr-1.5" />
                  <span>Edit Enquiry</span>
                </Button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Inline Edit Enquiry & Reply Panel (directly inside Enquiry page, no popup modal) */}
      {isEditModalOpen && selectedEnquiry && (
        <div className="bg-white rounded-3xl border-2 border-amber-300 shadow-md p-6 space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-base font-black text-navy uppercase tracking-wide">
              Edit Enquiry &amp; Dispatch Reply
            </h3>
            <button
              type="button"
              onClick={() => setIsEditModalOpen(false)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
            >
              Close Panel
            </button>
          </div>
          <form onSubmit={handleSaveEnquiry} className="space-y-4 text-xs text-darkText">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="font-semibold text-darkText">Name *</label>
                <input
                  type="text"
                  name="name"
                  required
                  value={editForm.name}
                  onChange={handleEditFieldChange}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-darkText">Email *</label>
                <input
                  type="email"
                  name="email"
                  required
                  value={editForm.email}
                  onChange={handleEditFieldChange}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-darkText">Phone</label>
                <input
                  type="text"
                  name="phone"
                  value={editForm.phone}
                  onChange={handleEditFieldChange}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="font-semibold text-darkText">Company Name</label>
                <input
                  type="text"
                  name="companyName"
                  value={editForm.companyName}
                  onChange={handleEditFieldChange}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-darkText">GSTIN</label>
                <input
                  type="text"
                  name="gstin"
                  value={editForm.gstin}
                  onChange={handleEditFieldChange}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-darkText">Delivery Location</label>
                <input
                  type="text"
                  name="deliveryLocation"
                  value={editForm.deliveryLocation}
                  onChange={handleEditFieldChange}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-semibold text-darkText">Enquiry Type</label>
                <select
                  name="enquiryType"
                  value={editForm.enquiryType}
                  onChange={handleEditFieldChange}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold"
                >
                  {ENQUIRY_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-darkText">Workflow Status</label>
                <select
                  name="status"
                  value={editForm.status}
                  onChange={handleEditFieldChange}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold capitalize"
                >
                  {ENQUIRY_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="font-semibold text-darkText">Brand</label>
                <input
                  type="text"
                  name="brand"
                  value={editForm.brand}
                  onChange={handleEditFieldChange}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-darkText">Part Number</label>
                <input
                  type="text"
                  name="partNumber"
                  value={editForm.partNumber}
                  onChange={handleEditFieldChange}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-darkText">Quantity</label>
                <input
                  type="number"
                  min="0"
                  name="quantity"
                  value={editForm.quantity}
                  onChange={handleEditFieldChange}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-darkText">Target Price (₹)</label>
                <input
                  type="number"
                  min="0"
                  name="targetPrice"
                  value={editForm.targetPrice}
                  onChange={handleEditFieldChange}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-darkText">Subject *</label>
              <input
                type="text"
                name="subject"
                required
                value={editForm.subject}
                onChange={handleEditFieldChange}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-darkText">Enquiry Message *</label>
              <textarea
                rows={4}
                name="message"
                required
                value={editForm.message}
                onChange={handleEditFieldChange}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-darkText">Internal Admin Note</label>
              <input
                type="text"
                name="internalNotes"
                placeholder="Private note for staff"
                value={editForm.internalNotes}
                onChange={handleEditFieldChange}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-darkText">
                Optional Email Reply to Customer
                <span className="text-secondaryText font-normal"> (leave blank to save edits only)</span>
              </label>
              <textarea
                rows={3}
                name="replyMessage"
                placeholder="Compose direct response to send to the customer's email..."
                value={editForm.replyMessage}
                onChange={handleEditFieldChange}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>

            <div className="pt-4 border-t flex justify-end gap-3">
              <Button type="button" variant="secondary" onClick={() => setIsEditModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={modalLoading}>
                <Send className="w-3.5 h-3.5 mr-1.5" />
                <span>{editForm.replyMessage.trim() ? 'Save & Send Reply' : 'Save Changes'}</span>
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
