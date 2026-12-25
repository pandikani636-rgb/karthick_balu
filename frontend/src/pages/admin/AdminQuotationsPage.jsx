import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  FileSpreadsheet,
  CheckCircle,
  XCircle,
  Clock,
  Search,
  Eye,
  Building2,
  Mail,
  Phone,
  Send,
  AlertCircle,
  Filter,
  Plus,
  Edit,
  Printer,
  Download,
  Image as ImageIcon,
  User,
  Trash2,
  ArrowRight,
  ExternalLink,
  RefreshCw,
  FileText,
  DollarSign,
  X,
  Maximize2,
  Receipt,
} from 'lucide-react';
import api, { getAssetUrl } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Spinner } from '../../components/common/Spinner';
import { BalumuniInvoice } from '../../components/common/BalumuniInvoice';
import { QuotationExcelViewer } from '../../components/common/QuotationExcelViewer';
import { EditQuotationModal } from '../../components/common/EditQuotationModal';
import { Pagination } from '../../components/common/Pagination';
import { ProductsTableDropdown } from '../../components/common/ProductsTableDropdown';
import { formatCurrency, formatInvoiceCurrency, formatDateTime, formatDate, roundInvoiceAmount } from '../../utils/formatters';
import { showSuccessAlert, showErrorAlert, showConfirmDialog, showToast } from '../../utils/alerts';

export const AdminQuotationsPage = () => {
  const [activeTab, setActiveTab] = useState('quotations'); // 'quotations' | 'customer_images'
  const [quotations, setQuotations] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [thisMonthCount, setThisMonthCount] = useState(0);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [customerTypeFilter, setCustomerTypeFilter] = useState('');
  const [page, setPage] = useState(1);

  // Customer Uploaded Images State (Requirement 8)
  const [customerUploads, setCustomerUploads] = useState([]);
  const [uploadsLoading, setUploadsLoading] = useState(false);
  const [imageSearch, setImageSearch] = useState('');
  const [zoomedImage, setZoomedImage] = useState(null);
  const [editingUpload, setEditingUpload] = useState(null);
  const [uploadEditForm, setUploadEditForm] = useState({ status: 'pending', quotedAmount: '0', adminNotes: '' });
  const [savingUploadEdit, setSavingUploadEdit] = useState(false);

  // View / Print / PDF / Excel Modal with BalumuniInvoice & QuotationExcelViewer
  const [viewingQuotation, setViewingQuotation] = useState(null);
  const [viewMode, setViewMode] = useState('quotation'); // 'quotation' | 'excel' | 'invoice'

  // Admin Manual Invoice Modal State
  const createDefaultManualInvoice = () => ({
    name: '',
    email: '',
    phone: '',
    companyName: '',
    gstin: '',
    deliveryLocation: '',
    deliveryCharge: '0',
    taxRate: '18',
    paymentTerms: '7 DAYS CREDIT',
    deliveryTerms: 'DOORSTEP TO CLIENT',
    notes: '',
    items: [{ description: '', partNumber: '', hsn: '8482', quantity: '1', rate: '' }],
  });
  const [isManualInvoiceModalOpen, setIsManualInvoiceModalOpen] = useState(false);
  const [manualInvoiceForm, setManualInvoiceForm] = useState(createDefaultManualInvoice);
  const [savingManualInvoice, setSavingManualInvoice] = useState(false);

  // Approval Modal
  const [selectedQuotation, setSelectedQuotation] = useState(null);
  const [approvedPrice, setApprovedPrice] = useState(0);
  const [adminNotes, setAdminNotes] = useState('');
  const [replyMessage, setReplyMessage] = useState('');
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [approving, setApproving] = useState(false);

  // Rejection Modal
  const [rejectionReason, setRejectionReason] = useState('');
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejecting, setRejecting] = useState(false);

  // Edit Quotation Modal (Requirement 6)
  const [editingQuotation, setEditingQuotation] = useState(null);
  const [editMode, setEditMode] = useState('quotation');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Admin Manual Create Quotation Modal (Requirement 11)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [existingCustomers, setExistingCustomers] = useState([]);
  const [createFormData, setCreateFormData] = useState({
    customerType: 'new', // 'existing' | 'new'
    customerId: '',
    name: '',
    phone: '',
    email: '',
    companyName: '',
    deliveryLocation: '',
    gstin: '',
    paymentTerms: '7 DAYS CREDIT',
    deliveryTerms: 'DOORSTEP TO CLIENT',
    sendEmailAfterCreate: false,
    items: [
      {
        category: 'PIX V-Belt',
        partNumber: '',
        name: '',
        hsn: '8482',
        quantity: 1,
        mrp: 1000,
        discountPercentage: 48,
        rate: 520,
        amount: 520,
      },
    ],
  });
  const [creatingQuotation, setCreatingQuotation] = useState(false);

  // Fetch Quotations
  const fetchQuotations = async () => {
    setLoading(true);
    try {
      const res = await api.get('/enquiries', {
        params: {
          type: 'rfq',
          layer: 'quotation',
          page,
          limit: 10,
          search: search.trim() || undefined,
          status: statusFilter || undefined,
          customerType: customerTypeFilter || undefined,
        },
      });

      if (res.data?.success) {
        setQuotations(res.data.data || []);
        setPagination(res.data.pagination || { page: 1, pages: 1, total: 0 });
        if (res.data.thisMonthTotal !== undefined) {
          setThisMonthCount(res.data.thisMonthTotal);
        } else {
          const currentMonth = new Date().getMonth();
          const currentYear = new Date().getFullYear();
          const count = (res.data.data || []).filter((q) => {
            const d = new Date(q.createdAt);
            return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
          }).length;
          setThisMonthCount(count);
        }
      }
    } catch (err) {
      console.error('[Quotations Fetch Error]', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Customer Uploaded Images (Requirement 8)
  const fetchCustomerUploads = async () => {
    setUploadsLoading(true);
    try {
      let res;
      try {
        res = await api.get('/user-uploads', {
          params: {
            limit: 50,
            search: imageSearch.trim() || undefined,
          },
        });
      } catch (e) {
        res = await api.get('/user-uploads/admin', {
          params: {
            limit: 50,
            search: imageSearch.trim() || undefined,
          },
        });
      }

      if (res?.data?.success) {
        setCustomerUploads(res.data.data || []);
      }
    } catch (err) {
      console.error('[Uploads Fetch Error]', err);
    } finally {
      setUploadsLoading(false);
    }
  };

  // Fetch Customers for manual creation dropdown
  const fetchExistingCustomers = async () => {
    try {
      const res = await api.get('/users/customers?limit=100');
      if (res.data?.success) {
        setExistingCustomers(res.data.data || []);
      }
    } catch (err) {
      console.warn('[Customers list load error]', err);
    }
  };

  useEffect(() => {
    fetchQuotations();
    fetchCustomerUploads();
  }, [statusFilter, customerTypeFilter, page]);

  useEffect(() => {
    if (activeTab === 'customer_images') {
      fetchCustomerUploads();
    }
  }, [activeTab]);

  // Format Sequential Quotation Number: consistent QUO-001-12-2026 format
  const formatQuotationNumber = (q) => {
    if (!q) return 'QUO-001-12-2026';
    if (q.quotationNumber && /^QUO-/i.test(String(q.quotationNumber).trim())) {
      return String(q.quotationNumber).trim();
    }
    if (q.quotationNumber && String(q.quotationNumber).trim()) {
      return String(q.quotationNumber).trim();
    }
    const seq = q.monthlySequence || 1;
    const d = q.createdAt ? new Date(q.createdAt) : new Date();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = String(d.getFullYear());
    return `QUO-${String(seq).padStart(3, '0')}-${month}-${year}`;
  };

  // Image card handlers (View, Excel View, Edit, Delete)
  const findLinkedQuotationForUpload = (up) => {
    const phone = String(up.customerPhone || '').trim();
    const email = String(up.customerEmail || '').trim().toLowerCase();
    const name = String(up.customerName || up.contactPerson || '').trim().toLowerCase();
    return quotations.find(
      (q) =>
        (phone && q.phone && String(q.phone).trim() === phone) ||
        (email && q.email && String(q.email).trim().toLowerCase() === email) ||
        (name && q.name && String(q.name).trim().toLowerCase() === name)
    );
  };

  const handleOpenUploadExcel = async (up) => {
    const localMatch = findLinkedQuotationForUpload(up);
    if (localMatch) {
      handleOpenViewModal(localMatch, 'excel');
      return;
    }
    const searchTerm = up.customerPhone || up.customerEmail || up.customerName || '';
    if (searchTerm) {
      try {
        const res = await api.get('/enquiries', {
          params: { type: 'rfq', layer: 'quotation', search: searchTerm, limit: 1 },
        });
        const found = res.data?.data?.[0];
        if (found) {
          handleOpenViewModal(found, 'excel');
          return;
        }
      } catch {
        // fall through to info toast
      }
    }
    // Build preview Excel view directly from the upload record if no linked quotation exists yet
    handleOpenViewModal(
      {
        _id: up._id,
        name: up.customerName || up.contactPerson || 'Customer',
        companyName: up.companyName || '',
        phone: up.customerPhone || '',
        email: up.customerEmail || '',
        deliveryLocation: up.city || '',
        gstin: up.gstNumber || '',
        createdAt: up.createdAt,
        status: up.status || 'pending',
        items: [
          {
            category: up.brand || 'Uploaded Specification',
            partNumber: up.partNumber || 'UPLOAD-SPEC',
            name: up.partNotes || up.originalFileName || 'Customer Uploaded Item',
            description: up.partNotes || up.originalFileName || 'Customer Uploaded Item',
            hsn: '8482',
            quantity: Number(up.quantity) || 1,
            mrp: Number(up.quotedAmount) || 0,
            discountPercentage: 0,
            rate: Number(up.quotedAmount) || 0,
            amount: (Number(up.quotedAmount) || 0) * (Number(up.quantity) || 1),
          },
        ],
      },
      'excel'
    );
  };

  const handleOpenUploadEdit = (up) => {
    const localMatch = findLinkedQuotationForUpload(up);
    if (localMatch) {
      handleOpenEditModal(localMatch, 'quotation');
      return;
    }
    setEditingUpload(up);
    setUploadEditForm({
      status: up.status || 'pending',
      quotedAmount: String(up.quotedAmount || 0),
      adminNotes: up.adminNotes || '',
    });
  };

  const handleSaveUploadEdit = async (e) => {
    e.preventDefault();
    if (!editingUpload) return;
    setSavingUploadEdit(true);
    try {
      await api.patch(`/user-uploads/admin/${editingUpload._id}`, {
        status: uploadEditForm.status,
        quotedAmount: Number(uploadEditForm.quotedAmount) || 0,
        adminNotes: uploadEditForm.adminNotes,
      });
      showSuccessAlert('Updated', 'Uploaded image record updated successfully.');
      setEditingUpload(null);
      fetchCustomerUploads();
    } catch (err) {
      showErrorAlert('Update Failed', err.response?.data?.message || err.message);
    } finally {
      setSavingUploadEdit(false);
    }
  };

  const handleDeleteUpload = async (up) => {
    const confirmed = await showConfirmDialog(
      'Delete Uploaded Image?',
      `Delete image uploaded by ${up.companyName || up.customerName || 'Customer'}?`
    );
    if (!confirmed) return;
    try {
      await api.delete(`/user-uploads/admin/${up._id}`);
      showToast('Uploaded image deleted');
      fetchCustomerUploads();
    } catch (err) {
      showErrorAlert('Delete Failed', err.response?.data?.message || err.message);
    }
  };

  // Format Enquiry Number strictly as: {seq}/{month}/{year} (e.g. 1/11/26)
  const formatEnquiryNumber = (q) => {
    if (!q) return '1/11/26';
    const d = q.createdAt ? new Date(q.createdAt) : new Date();
    const month = d.getMonth() + 1;
    const year = String(d.getFullYear()).slice(-2);
    if (q.monthlySequence) return `${q.monthlySequence}/${month}/${year}`;
    const raw = q.quotationNumber || q.enquiryNumber || '';
    const match = raw.match(/(\d+)[/-](\d+)[/-](\d+)/);
    if (match) return `${match[1]}/${match[2]}/${match[3]}`;
    return `1/${month}/${year}`;
  };

  // Open BalumuniInvoice / Excel Viewer Modal
  const handleOpenViewModal = (q, mode = 'quotation') => {
    setViewingQuotation(q);
    setViewMode(mode);
  };

  // Manual Invoice Creation Modal handlers
  const handleOpenManualInvoiceModal = (quotation = null) => {
    if (quotation) {
      const mappedItems =
        Array.isArray(quotation.items) && quotation.items.length > 0
          ? quotation.items.map((it) => {
              const rawDesc = String(it.description || '').trim();
              const cat = String(it.category || '').trim();
              const part = String(it.partNumber || '').trim();
              const name = String(it.name || '').trim();
              const cleanDesc =
                rawDesc &&
                cat &&
                part &&
                (rawDesc.toLowerCase() === `${cat} ${part}`.trim().toLowerCase() ||
                  rawDesc.toLowerCase().startsWith(`${cat.toLowerCase()} `))
                  ? name || part || rawDesc.slice(cat.length).trim()
                  : rawDesc || name || part || 'Industrial Item';
              return {
                description: cleanDesc,
                partNumber: it.partNumber || '',
                hsn: it.hsn || '8482',
                quantity: String(it.quantity || 1),
                rate: String(it.rate || it.mrp || 0),
              };
            })
          : [
              {
                description: quotation.partNumber
                  ? `${quotation.brand ? quotation.brand + ' - ' : ''}${quotation.partNumber}`
                  : quotation.subject || 'Industrial Part',
                partNumber: quotation.partNumber || '',
                hsn: '8482',
                quantity: String(quotation.quantity || 1),
                rate: String(quotation.approvedPrice || quotation.targetPrice || 0),
              },
            ];

      setManualInvoiceForm({
        name: quotation.name || '',
        email: quotation.email || '',
        phone: quotation.phone || '',
        companyName: quotation.companyName || '',
        gstin: quotation.gstin || '',
        deliveryLocation: quotation.deliveryLocation || '',
        deliveryCharge: String(quotation.deliveryCharge || 0),
        taxRate: String(quotation.taxRate || 18),
        paymentTerms: quotation.paymentTerms || '7 DAYS CREDIT',
        deliveryTerms: quotation.deliveryTerms || 'DOORSTEP TO CLIENT',
        notes: quotation.quotationNumber ? `Manual invoice for Quotation ${quotation.quotationNumber}` : '',
        items: mappedItems,
      });
    } else {
      setManualInvoiceForm(createDefaultManualInvoice());
    }
    setIsManualInvoiceModalOpen(true);
  };

  const handleUpdateManualInvoiceItem = (idx, field, value) => {
    setManualInvoiceForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === idx ? { ...item, [field]: value } : item)),
    }));
  };

  const handleAddManualInvoiceItem = () => {
    setManualInvoiceForm((prev) => ({
      ...prev,
      items: [...prev.items, { description: '', partNumber: '', hsn: '8482', quantity: '1', rate: '' }],
    }));
  };

  const handleRemoveManualInvoiceItem = (idx) => {
    setManualInvoiceForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const handleManualInvoiceSubmit = async (e) => {
    e.preventDefault();
    setSavingManualInvoice(true);
    try {
      const payload = {
        ...manualInvoiceForm,
        deliveryCharge: Number(manualInvoiceForm.deliveryCharge) || 0,
        taxRate: Number(manualInvoiceForm.taxRate) || 18,
        items: manualInvoiceForm.items.map((it) => ({
          description: it.description.trim(),
          partNumber: (it.partNumber || '').trim(),
          hsn: (it.hsn || '8482').trim(),
          quantity: Number(it.quantity) || 1,
          rate: Number(it.rate) || 0,
        })),
      };
      const res = await api.post('/enquiries/admin-invoice', payload);
      if (res.data?.success) {
        const createdInvoice = res.data.data;
        setIsManualInvoiceModalOpen(false);
        setManualInvoiceForm(createDefaultManualInvoice());
        setViewingQuotation(createdInvoice);
        setViewMode('invoice');
        fetchQuotations();
        showSuccessAlert(
          'Manual Invoice Generated!',
          `Invoice ${createdInvoice.invoiceNumber || ''} has been generated successfully.`
        );
      }
    } catch (err) {
      showErrorAlert('Manual Invoice Failed', err.response?.data?.message || err.message);
    } finally {
      setSavingManualInvoice(false);
    }
  };

  // Generate Invoice from Existing Quotation (Requirement 10)
  const handleGenerateInvoice = async (quotationId) => {
    try {
      const res = await api.post(`/enquiries/${quotationId}/generate-invoice`);
      if (res.data?.success) {
        showSuccessAlert(
          'Tax Invoice Generated!',
          `Invoice ${res.data.data?.invoiceNumber || ''} generated successfully from Quotation.`
        );
        setViewingQuotation(res.data.data);
        setViewMode('invoice');
        fetchQuotations();
      }
    } catch (err) {
      showErrorAlert('Invoice Generation Failed', err.response?.data?.message || err.message);
    }
  };

  // Email Quotation / Invoice to Customer (Requirement 11)
  const handleSendEmail = async (quotation, forcedMode = null) => {
    const targetEmail = quotation.email || prompt('Enter recipient email address:');
    if (!targetEmail) return;

    const isInvoiceDoc = forcedMode === 'invoice' && Boolean(quotation.invoiceGenerated);

    try {
      showToast(`Dispatching official ${isInvoiceDoc ? 'tax invoice' : 'quotation'} PDF via email...`);
      const res = await api.post(`/enquiries/${quotation._id}/send-email`, {
        recipientEmail: targetEmail,
        isInvoice: isInvoiceDoc,
      });
      if (res.data?.success) {
        showSuccessAlert(
          isInvoiceDoc ? 'Invoice Emailed!' : 'Quotation Emailed!',
          `${isInvoiceDoc ? 'Invoice' : `Quotation ${formatQuotationNumber(quotation)}`} has been successfully dispatched to ${targetEmail} from balumuniandassociates@gmail.com.`
        );
      }
    } catch (err) {
      showErrorAlert('Email Dispatch Failed', err.response?.data?.message || err.message);
    }
  };

  // Approval Handlers
  const handleOpenApproveModal = (q) => {
    setSelectedQuotation(q);
    setApprovedPrice(q.approvedPrice || q.targetPrice || q.totalAmount || 0);
    setAdminNotes(q.internalNotes || '');
    setReplyMessage(
      `We have approved your quotation for ${q.partNumber || 'requested items'}. Official GST tax invoice and Delhivery dispatch will proceed upon confirmation.`
    );
    setIsApproveModalOpen(true);
  };

  const handleApproveSubmit = async (e) => {
    e.preventDefault();
    setApproving(true);
    try {
      const res = await api.patch(`/enquiries/${selectedQuotation._id}/approve`, {
        approvedPrice,
        adminNotes,
        replyMessage,
      });

      if (res.data?.success) {
        if (res.data.emailSent) {
          showSuccessAlert('Quotation Approved!', 'The quotation PDF has been emailed to the customer.');
        } else {
          showErrorAlert('Quotation Approved, Email Failed', 'The quotation was approved, but the PDF email could not be delivered.');
        }
        setIsApproveModalOpen(false);
        fetchQuotations();
      }
    } catch (err) {
      showErrorAlert('Approval Error', err.message);
    } finally {
      setApproving(false);
    }
  };

  // Rejection Handlers
  const handleOpenRejectModal = (q) => {
    setSelectedQuotation(q);
    setRejectionReason('Requested part or specifications currently out of stock / discontinued by OEM.');
    setIsRejectModalOpen(true);
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    setRejecting(true);
    try {
      const res = await api.patch(`/enquiries/${selectedQuotation._id}/reject`, {
        reason: rejectionReason,
        adminNotes,
      });

      if (res.data?.success) {
        showSuccessAlert('Quotation Rejected', 'Customer has been notified of the status update.');
        setIsRejectModalOpen(false);
        fetchQuotations();
      }
    } catch (err) {
      showErrorAlert('Rejection Error', err.message);
    } finally {
      setRejecting(false);
    }
  };

  // Edit Quotation Modal (Requirement 6)
  const handleOpenEditModal = (q, explicitMode = null) => {
    setEditingQuotation(q);
    setEditMode(explicitMode || (q?.invoiceGenerated ? 'invoice' : 'quotation'));
    setIsEditModalOpen(true);
  };

  const handleQuotationSaved = (updatedDoc) => {
    if (updatedDoc) {
      setQuotations((prev) =>
        prev.map((item) => (item._id === updatedDoc._id ? updatedDoc : item))
      );
      if (viewingQuotation?._id === updatedDoc._id) {
        setViewingQuotation(updatedDoc);
      }
    }
    fetchQuotations();
  };

  const handleDeleteQuotation = async (q) => {
    const confirmed = await showConfirmDialog(
      'Delete Quotation Only?',
      `Delete ${formatQuotationNumber(q)} (${q.companyName || q.name || 'Customer'})? The linked Enquiry and Invoice will remain unchanged.`
    );
    if (!confirmed) return;

    try {
      const res = await api.delete(`/enquiries/${q._id}/quotation`);
      if (res.data?.success) {
        showToast('Quotation deleted independently');
        if (viewingQuotation?._id === q._id) {
          setViewingQuotation(null);
        }
        fetchQuotations();
      }
    } catch (err) {
      showErrorAlert('Delete Failed', err.response?.data?.message || err.message);
    }
  };

  // Admin Manual Create Quotation (Requirement 11)
  const handleOpenCreateModal = () => {
    fetchExistingCustomers();
    setCreateFormData({
      customerType: 'new',
      customerId: '',
      name: '',
      phone: '',
      email: '',
      companyName: '',
      deliveryLocation: '',
      gstin: '',
      paymentTerms: '7 DAYS CREDIT',
      deliveryTerms: 'DOORSTEP TO CLIENT',
      sendEmailAfterCreate: false,
      items: [
        {
          category: 'PIX V-Belt',
          partNumber: 'C-98',
          name: 'PIX Heavy Duty Wrapped V-Belt',
          hsn: '8482',
          quantity: 2,
          mrp: 1250,
          discountPercentage: 48,
          rate: 650,
          amount: 1300,
        },
      ],
    });
    setIsCreateModalOpen(true);
  };

  const handleSelectCustomerForCreate = (customerId) => {
    const cust = existingCustomers.find((c) => c._id === customerId);
    if (cust) {
      setCreateFormData((prev) => ({
        ...prev,
        customerId,
        name: cust.name || '',
        phone: cust.phone || '',
        email: cust.email || '',
        companyName: cust.companyName || '',
        deliveryLocation: cust.address?.city || '',
        gstin: cust.gstin || '',
      }));
    }
  };

  const handleUpdateCreateItem = (index, field, value) => {
    const updated = [...createFormData.items];
    updated[index] = { ...updated[index], [field]: value };

    if (field === 'mrp' || field === 'discountPercentage' || field === 'quantity') {
      const mrp = Number(field === 'mrp' ? value : updated[index].mrp) || 0;
      const disc = Number(field === 'discountPercentage' ? value : updated[index].discountPercentage) || 0;
      const qty = Number(field === 'quantity' ? value : updated[index].quantity) || 1;
      const rate = Math.round(mrp * (1 - disc / 100));
      updated[index].rate = rate;
      updated[index].amount = rate * qty;
    }
    setCreateFormData({ ...createFormData, items: updated });
  };

  const handleAddCreateItem = () => {
    setCreateFormData({
      ...createFormData,
      items: [
        ...createFormData.items,
        {
          category: 'NBC Bearing',
          partNumber: '',
          name: '',
          hsn: '8482',
          quantity: 1,
          mrp: 1000,
          discountPercentage: 48,
          rate: 520,
          amount: 520,
        },
      ],
    });
  };

  const handleRemoveCreateItem = (index) => {
    setCreateFormData({
      ...createFormData,
      items: createFormData.items.filter((_, idx) => idx !== index),
    });
  };

  const handleCreateQuotationSubmit = async (e) => {
    e.preventDefault();
    if (!createFormData.name || !createFormData.phone) {
      showErrorAlert('Missing Information', 'Customer name and phone number are required.');
      return;
    }

    setCreatingQuotation(true);
    try {
      const subtotal = createFormData.items.reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
      const taxRate = 18;
      const taxAmount = Math.round(subtotal * 0.18 * 100) / 100;
      const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;

      const payload = {
        name: createFormData.name,
        phone: createFormData.phone,
        email: createFormData.email,
        companyName: createFormData.companyName,
        deliveryLocation: createFormData.deliveryLocation,
        gstin: createFormData.gstin,
        paymentTerms: createFormData.paymentTerms,
        deliveryTerms: createFormData.deliveryTerms,
        items: createFormData.items,
        subtotal,
        taxRate,
        taxAmount,
        totalAmount,
        sendEmail: createFormData.sendEmailAfterCreate,
      };

      const res = await api.post('/enquiries/admin-create', payload);
      if (res.data?.success) {
        showSuccessAlert(
          'Quotation Created Successfully!',
          `Quotation ${formatQuotationNumber(res.data.data)} has been generated sequentially.${
            createFormData.sendEmailAfterCreate ? ' An email with the official PDF has been dispatched.' : ''
          }`
        );
        setIsCreateModalOpen(false);
        fetchQuotations();
        // Immediately open the newly created quotation in view modal
        setViewingQuotation(res.data.data);
        setViewMode('quotation');
      }
    } catch (err) {
      showErrorAlert('Creation Error', err.response?.data?.message || err.message);
    } finally {
      setCreatingQuotation(false);
    }
  };

  const getStatusBadge = (st) => {
    switch (st) {
      case 'approved':
        return 'bg-emerald-50 text-emerald-800 border-emerald-300';
      case 'rejected':
        return 'bg-rose-50 text-rose-800 border-rose-300';
      case 'in_progress':
        return 'bg-blue-50 text-blue-800 border-blue-300';
      default:
        return 'bg-amber-50 text-amber-800 border-amber-300';
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Banner with Uppercase Headings (Requirement 14) */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
              BALUMUNI AND ASSOCIATES • QUOTATION SYSTEM
            </span>
          </div>
          <h2 className="text-xl font-black text-navy uppercase tracking-wide mt-1 flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-primary" />
            <span>QUOTATION</span>
          </h2>
          <p className="text-xs text-secondaryText mt-1">
            Review submitted enquiries, approve to automatically generate quotations and send email notifications, edit details, and generate invoices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-bold bg-amber-50 text-amber-900 border border-amber-300 px-3.5 py-1.5 rounded-xl shadow-xs">
            THIS MONTH QUOTATIONS: <strong className="font-mono text-sm ml-1 text-amber-950">{thisMonthCount}</strong>
          </span>
          <span className="text-xs font-bold bg-lightBlue text-primary px-3.5 py-1.5 rounded-xl border border-blue-200">
            TOTAL OVERALL: {pagination.total}
          </span>
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white font-black text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer hover:shadow-lg active:scale-95 uppercase tracking-wide"
          >
            <Plus className="w-4 h-4" />
            <span>CREATE QUOTATION</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenManualInvoiceModal(null)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer hover:shadow-lg active:scale-95 uppercase tracking-wide"
          >
            <Receipt className="w-4 h-4" />
            <span>+ MANUAL INVOICE</span>
          </button>
        </div>
      </div>

      {/* Tabs: Quotations vs Customer Uploaded Images (Requirement 8) */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('quotations')}
          className={`px-5 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer uppercase tracking-wider ${
            activeTab === 'quotations'
              ? 'bg-navy text-white shadow-md'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>ALL QUOTATIONS ({pagination.total})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('customer_images')}
          className={`px-5 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer uppercase tracking-wider ${
            activeTab === 'customer_images'
              ? 'bg-navy text-white shadow-md'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <ImageIcon className="w-4 h-4 text-amber-500" />
          <span>CUSTOMER UPLOADED IMAGES ({customerUploads.length})</span>
        </button>
      </div>

      {/* TAB 1: ALL QUOTATIONS */}
      {activeTab === 'quotations' && (
        <div className="space-y-4">
          {/* Filter and Search Bar */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search ENQ #, part #, company, or customer..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchQuotations()}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:outline-none"
              />
              <Button variant="secondary" size="sm" onClick={() => { setPage(1); fetchQuotations(); }}>
                Search
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={customerTypeFilter}
                onChange={(e) => {
                  setCustomerTypeFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-navy"
              >
                <option value="">ALL CUSTOMERS</option>
                <option value="new">NEW CUSTOMERS</option>
                <option value="existing">EXISTING CUSTOMERS</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-700"
              >
                <option value="">ALL STATUSES</option>
                <option value="new">PENDING REVIEW (NEW)</option>
                <option value="approved">APPROVED</option>
                <option value="rejected">REJECTED</option>
                <option value="in_progress">IN PROGRESS</option>
              </select>

              <button
                type="button"
                onClick={fetchQuotations}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                title="Refresh Quotations"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quotations Table */}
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
                      <th className="py-3.5 px-4 whitespace-nowrap min-w-[155px]">QUOTATION NO</th>
                      <th className="py-3.5 px-4">CLIENT / COMPANY</th>
                      <th className="py-3.5 px-4">PRODUCTS & IMAGES</th>
                      <th className="py-3.5 px-4 text-right">TOTAL AMOUNT</th>
                      <th className="py-3.5 px-4 text-center">STATUS</th>
                      <th className="py-3.5 px-4 text-center">INVOICE</th>
                      <th className="py-3.5 px-4">DATE</th>
                      <th className="py-3.5 px-4 text-left min-w-[280px]">ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {quotations.map((q) => {
                      const formattedEnq = formatQuotationNumber(q);
                      const hasImages = Array.isArray(q.customerImages) && q.customerImages.length > 0;
                      const itemsCount = Array.isArray(q.items) && q.items.length > 0 ? q.items.length : 1;
                      const totalAmt = q.totalAmount || q.approvedPrice || q.targetPrice || 0;

                      return (
                        <tr
                          key={q._id}
                          onClick={() => handleOpenViewModal(q, 'quotation')}
                          className="hover:bg-blue-50/70 transition-colors cursor-pointer group"
                          title="Click this row to view customer quotation details and products"
                        >
                          {/* Sequential Quotation Number */}
                          <td className="py-3.5 px-4 font-mono font-bold whitespace-nowrap min-w-[155px]">
                            <span className="text-sm font-black text-primary block group-hover:text-blue-700 transition-colors whitespace-nowrap">
                              {formattedEnq}
                            </span>
                            <span className="text-[11px] font-sans font-bold text-slate-700 block mt-0.5 whitespace-nowrap">
                              Enq: {formatEnquiryNumber(q)}
                            </span>
                            <span className="inline-block mt-0.5 text-[10px] font-sans font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 whitespace-nowrap">
                              #{q.monthlySequence || 1} this month
                            </span>
                          </td>

                          {/* Client / Company (Company Name prominently on top, Customer Name below) */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-black text-navy text-sm group-hover:text-primary transition-colors leading-tight">
                                {q.companyName || q.name || 'Customer'}
                              </p>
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
                            <p className="text-[11px] text-secondaryText mt-0.5">
                              {q.phone ? `${q.phone}${q.email ? ' • ' : ''}` : ''}
                              {q.email ? (
                                <a
                                  href={`mailto:${q.email}`}
                                  className="text-primary hover:underline font-medium"
                                  onClick={(e) => e.stopPropagation()}
                                  title={`Send email to ${q.email}`}
                                >
                                  {q.email}
                                </a>
                              ) : null}
                            </p>
                            {q.deliveryLocation && (
                              <span className="text-[10px] text-slate-400 block font-medium">
                                Hub: {q.deliveryLocation}
                              </span>
                            )}
                          </td>

                          {/* Products & Images with Interactive Dropdown + Motor Specs */}
                          <td className="py-3.5 px-4 whitespace-nowrap min-w-[210px]" onClick={(e) => e.stopPropagation()}>
                            <ProductsTableDropdown quotation={q} />
                            {q.motorDetails && (
                              <div className="mt-1.5 p-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-[10px] text-indigo-950 font-semibold max-w-[260px] whitespace-normal leading-snug">
                                <span className="font-black text-indigo-700 uppercase mr-1">Motor:</span>
                                {[
                                  q.motorDetails.brand,
                                  q.motorDetails.type,
                                  q.motorDetails.efficiency,
                                  q.motorDetails.pole ? `${q.motorDetails.pole}P` : '',
                                  q.motorDetails.rpm ? `${q.motorDetails.rpm}RPM` : '',
                                  q.motorDetails.material,
                                  q.motorDetails.ip ? `IP:${q.motorDetails.ip}` : '',
                                  q.motorDetails.frame,
                                  q.motorDetails.frameLength,
                                ]
                                  .filter(Boolean)
                                  .join(' • ')}
                              </div>
                            )}
                          </td>

                          {/* Total Amount (rounded integer, no decimals) */}
                          <td className="py-3.5 px-4 text-right font-mono font-black text-navy text-sm">
                            {totalAmt > 0 ? formatInvoiceCurrency(totalAmt) : 'Best Wholesale'}
                          </td>

                          {/* Status */}
                          <td className="py-3.5 px-4 text-center">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${getStatusBadge(q.status)}`}>
                              {q.status}
                            </span>
                          </td>

                          {/* Invoice Status (Requirement 10) */}
                          <td className="py-3.5 px-4 text-center whitespace-nowrap min-w-[155px]" onClick={(e) => e.stopPropagation()}>
                            {q.invoiceGenerated ? (
                              <button
                                type="button"
                                onClick={() => handleOpenViewModal(q, 'invoice')}
                                className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg text-[11px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300 hover:bg-emerald-200 transition-colors cursor-pointer whitespace-nowrap"
                                title="Click to view generated invoice"
                              >
                                {q.invoiceNumber || 'INVOICE READY'}
                              </button>
                            ) : (
                              <div className="inline-flex flex-col items-stretch gap-1.5 w-[136px]">
                                <button
                                  type="button"
                                  onClick={() => handleGenerateInvoice(q._id)}
                                  className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-300 hover:bg-amber-100 hover:text-amber-900 hover:border-amber-300 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                                  title="Auto-generate official invoice from this quotation"
                                >
                                  <span>+ Generate Invoice</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenManualInvoiceModal(q)}
                                  className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                                  title="Customize details manually and generate invoice"
                                >
                                  <span>Manual Invoice</span>
                                </button>
                              </div>
                            )}
                          </td>

                          {/* Date */}
                          <td className="py-3.5 px-4 text-secondaryText text-[11px]">
                            {formatDate(q.createdAt)}
                          </td>

                          {/* Action Buttons: 1. View, 2. Excel View, 3. Edit, 4. Delete */}
                          <td className="py-3.5 px-4 text-left whitespace-nowrap min-w-[380px]" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-start gap-2">
                              {/* 1. View Official Quotation Button */}
                              <button
                                type="button"
                                onClick={() => handleOpenViewModal(q, 'quotation')}
                                className="h-8 px-3 min-w-[74px] rounded-xl bg-navy hover:bg-slate-800 text-white font-bold text-xs shadow-xs transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                title="View official quotation with print & PDF download"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View</span>
                              </button>

                              {/* 2. Excel View Button */}
                              <button
                                type="button"
                                onClick={() => handleOpenViewModal(q, 'excel')}
                                className="h-8 px-3 rounded-xl bg-[#185C37] hover:bg-[#134a2c] text-white font-bold text-xs shadow-xs transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                title="Open quotation in Excel spreadsheet format & export .xlsx"
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5" />
                                <span>Excel View</span>
                              </button>

                              {/* 3. Edit Quotation Button */}
                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(q, 'quotation')}
                                className="h-8 px-3 min-w-[70px] rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                title="Edit quotation products, pricing, and details"
                              >
                                <Edit className="w-3.5 h-3.5 text-slate-600" />
                                <span>Edit</span>
                              </button>

                              {/* 4. Delete Quotation Button */}
                              <button
                                type="button"
                                onClick={() => handleDeleteQuotation(q)}
                                className="h-8 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                title="Delete this quotation"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>

                              {/* Send Email Button */}
                              <button
                                type="button"
                                onClick={() => handleSendEmail(q)}
                                className="p-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-primary transition-all cursor-pointer"
                                title="Send quotation PDF via email"
                              >
                                <Mail className="w-3.5 h-3.5" />
                              </button>

                              {/* Quick Approve Button if not approved */}
                              {q.status !== 'approved' && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenApproveModal(q)}
                                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-all cursor-pointer"
                                  title="Approve Quotation"
                                >
                                  Approve
                                </button>
                              )}

                              {/* Quick Reject Button if not rejected */}
                              {q.status !== 'rejected' && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenRejectModal(q)}
                                  className="p-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 transition-all cursor-pointer"
                                  title="Reject Quotation"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* 10 Rows Per Page Pagination Controls */}
              <Pagination
                currentPage={page}
                totalPages={pagination.pages}
                totalItems={pagination.total}
                itemsPerPage={10}
                onPageChange={(newPage) => setPage(newPage)}
                itemName="quotations"
              />
            </>
            ) : (
              <div className="py-16 text-center text-xs text-secondaryText">
                No quotation requests found matching criteria.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CUSTOMER UPLOADED IMAGES SUBSECTION (Requirement 8) */}
      {activeTab === 'customer_images' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-black text-navy uppercase tracking-wide">
                Customer Uploaded Technical Specification Photos
              </h3>
              <p className="text-xs text-slate-500">
                All part nameplates, sample photos, and custom specifications uploaded by customers during RFQ/Quotation generation.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Search by customer name, city, phone..."
                value={imageSearch}
                onChange={(e) => setImageSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchCustomerUploads()}
                className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:outline-none w-64"
              />
              <Button variant="secondary" size="sm" onClick={fetchCustomerUploads}>
                Filter
              </Button>
            </div>
          </div>

          {uploadsLoading ? (
            <div className="py-20 flex justify-center bg-white rounded-3xl border border-slate-200">
              <Spinner size="lg" />
            </div>
          ) : customerUploads.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {customerUploads.map((up) => {
                const imgUrl = getAssetUrl(up.imageUrl || up.url);
                return (
                  <div
                    key={up._id}
                    className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden hover:shadow-md transition-all flex flex-col group"
                  >
                    {/* Image Thumbnail with zoom trigger */}
                    <div
                      className="relative h-48 bg-slate-100 overflow-hidden cursor-pointer"
                      onClick={() => setZoomedImage(imgUrl)}
                    >
                      <img
                        src={imgUrl}
                        alt={up.originalFileName || 'Customer uploaded part'}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={(e) => {
                          e.target.src = '/bannerImages/nbcandTapper role.webp';
                        }}
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white gap-1.5 font-bold text-xs">
                        <Maximize2 className="w-4 h-4" />
                        <span>Click to Enlarge</span>
                      </div>
                      <span className="absolute top-2 left-2 bg-navy/80 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                        {up.city || 'Hub'}
                      </span>
                    </div>

                    {/* Image Section Button Bar: 1. View, 2. Excel View, 3. Edit, 4. Delete */}
                    <div className="px-3 py-2.5 bg-slate-50 border-t border-slate-200 grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setZoomedImage(imgUrl)}
                        className="h-8 px-2 rounded-lg bg-navy hover:bg-slate-800 text-white font-bold text-[11px] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        title="View Image"
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenUploadExcel(up)}
                        className="h-8 px-2 rounded-lg bg-[#185C37] hover:bg-[#134a2c] text-white font-bold text-[11px] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        title="Excel View"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                        <span>Excel View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenUploadEdit(up)}
                        className="h-8 px-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-[11px] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        title="Edit"
                      >
                        <Edit className="w-3.5 h-3.5 shrink-0" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteUpload(up)}
                        className="h-8 px-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Delete</span>
                      </button>
                    </div>

                    {/* Metadata Card */}
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-black text-navy text-sm block truncate">
                              {up.companyName || up.customerName || up.contactPerson || 'Customer'}
                            </span>
                            {up.companyName && (up.customerName || up.contactPerson) && (
                              <span className="text-slate-600 font-semibold block text-xs truncate">
                                {up.customerName || up.contactPerson}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {formatDate(up.createdAt)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-slate-600 font-mono text-[11px]">
                          <Phone className="w-3 h-3 text-primary" />
                          <span>{up.customerPhone || 'N/A'}</span>
                        </div>
                        {up.partNotes && (
                          <p className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100 italic line-clamp-2">
                            "{up.partNotes}"
                          </p>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                        <a
                          href={imgUrl}
                          target="_blank"
                          rel="noreferrer"
                          download
                          className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" />
                          <span>Download High-Res</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => {
                            setSearch(up.customerName || up.customerPhone || '');
                            setActiveTab('quotations');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[10px] transition-colors cursor-pointer"
                        >
                          Find Quotation
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 p-16 text-center text-xs text-secondaryText">
              No customer uploaded images found.
            </div>
          )}
        </div>
      )}

      {/* Image Zoom Modal */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md animate-fadeIn cursor-pointer"
          onClick={() => setZoomedImage(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh] overflow-hidden rounded-2xl bg-black shadow-2xl p-2">
            <button
              type="button"
              onClick={() => setZoomedImage(null)}
              className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-white/20 hover:bg-white/40 text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={zoomedImage}
              alt="Zoomed customer specification"
              className="w-full h-auto max-h-[85vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}

      {/* VIEW MODAL: BALUMUNI INVOICE, QUOTATION & EXCEL FORMAT VIEW (Portal + Fixed Header + Independent Scroll) */}
      {viewingQuotation &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[200] flex items-start justify-center pt-4 sm:pt-6 pb-4 px-2 sm:px-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn print:p-0 print:bg-white">
            <div className={`relative w-full ${viewMode === 'excel' ? 'max-w-6xl' : 'max-w-5xl'} max-h-[94vh] flex flex-col bg-white rounded-3xl shadow-2xl overflow-hidden print:max-h-none print:shadow-none print:rounded-none`}>
              {/* Fixed View Mode Switcher Header */}
              <div className="bg-slate-900 text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 shrink-0 print:hidden">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                    {viewMode === 'invoice' ? 'INVOICE' : 'QUOTATION'}:
                  </span>
                  <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setViewMode('quotation')}
                      className={`px-3 py-1 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                        viewMode === 'quotation'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      QUOTATION PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('excel')}
                      className={`px-3 py-1 rounded-lg text-xs font-black transition-colors flex items-center gap-1.5 cursor-pointer ${
                        viewMode === 'excel'
                          ? 'bg-[#217346] text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>EXCEL FORMAT VIEW</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!viewingQuotation.invoiceGenerated) {
                          handleGenerateInvoice(viewingQuotation._id);
                        } else {
                          setViewMode('invoice');
                        }
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                        viewMode === 'invoice'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      INVOICE (FROM / TO)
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

              {/* Independently Scrollable Body */}
              <div className={`flex-1 min-h-0 overflow-y-auto overscroll-contain ${viewMode === 'excel' ? 'p-3 sm:p-5 bg-slate-50/60' : 'p-0 bg-white'} print:p-0 print:overflow-visible`}>
                {viewMode === 'excel' ? (
                  <QuotationExcelViewer
                    data={viewingQuotation}
                    mode="quotation"
                    onClose={() => setViewingQuotation(null)}
                    onGenerateInvoice={() => handleGenerateInvoice(viewingQuotation._id)}
                    onSendEmail={() => handleSendEmail(viewingQuotation)}
                  />
                ) : (
                  <BalumuniInvoice
                    data={viewingQuotation}
                    mode={viewMode === 'invoice' ? 'invoice' : 'quotation'}
                    onClose={() => setViewingQuotation(null)}
                    onGenerateInvoice={() => handleGenerateInvoice(viewingQuotation._id)}
                    onSendEmail={() => handleSendEmail(viewingQuotation, viewMode)}
                    onEdit={() => handleOpenEditModal(viewingQuotation, viewMode === 'invoice' ? 'invoice' : 'quotation')}
                  />
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MANUAL INVOICE GENERATION MODAL */}
      <Modal
        isOpen={isManualInvoiceModalOpen}
        onClose={() => setIsManualInvoiceModalOpen(false)}
        title="GENERATE MANUAL TAX INVOICE"
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleManualInvoiceSubmit} className="space-y-5 text-xs">
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Customer / Party Name *</span>
              <input
                required
                value={manualInvoiceForm.name}
                onChange={(e) => setManualInvoiceForm({ ...manualInvoiceForm, name: e.target.value })}
                placeholder="e.g. Senthil Kumar"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Email (optional)</span>
              <input
                type="email"
                value={manualInvoiceForm.email}
                onChange={(e) => setManualInvoiceForm({ ...manualInvoiceForm, email: e.target.value })}
                placeholder="client@company.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Phone</span>
              <input
                value={manualInvoiceForm.phone}
                onChange={(e) => setManualInvoiceForm({ ...manualInvoiceForm, phone: e.target.value })}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Company Name</span>
              <input
                value={manualInvoiceForm.companyName}
                onChange={(e) => setManualInvoiceForm({ ...manualInvoiceForm, companyName: e.target.value })}
                placeholder="Sri Lakshmi Textiles"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">GSTIN</span>
              <input
                value={manualInvoiceForm.gstin}
                onChange={(e) => setManualInvoiceForm({ ...manualInvoiceForm, gstin: e.target.value })}
                placeholder="33XXXXX0000X1Z5"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono uppercase"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Delivery Location</span>
              <input
                value={manualInvoiceForm.deliveryLocation}
                onChange={(e) => setManualInvoiceForm({ ...manualInvoiceForm, deliveryLocation: e.target.value })}
                placeholder="Srivilliputtur / Madurai"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </label>
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h4 className="font-black text-navy uppercase">Invoice Items</h4>
              <button
                type="button"
                onClick={handleAddManualInvoiceItem}
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 font-bold text-primary hover:bg-blue-100 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </button>
            </div>
            {manualInvoiceForm.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-1 items-end gap-2 rounded-2xl border border-slate-200 p-3 sm:grid-cols-12">
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-bold text-slate-700">Part #</span>
                  <input
                    value={item.partNumber || ''}
                    onChange={(e) => handleUpdateManualInvoiceItem(idx, 'partNumber', e.target.value)}
                    placeholder="C-98"
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 font-mono"
                  />
                </label>
                <label className="space-y-1 sm:col-span-4">
                  <span className="font-bold text-slate-700">Description *</span>
                  <input
                    required
                    value={item.description}
                    onChange={(e) => handleUpdateManualInvoiceItem(idx, 'description', e.target.value)}
                    placeholder="Item description"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 sm:col-span-1">
                  <span className="font-bold text-slate-700">HSN</span>
                  <input
                    value={item.hsn}
                    onChange={(e) => handleUpdateManualInvoiceItem(idx, 'hsn', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-2 py-2 font-mono"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-bold text-slate-700">Qty *</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={item.quantity}
                    onChange={(e) => handleUpdateManualInvoiceItem(idx, 'quantity', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-bold text-slate-700">Unit Rate (₹) *</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={item.rate}
                    onChange={(e) => handleUpdateManualInvoiceItem(idx, 'rate', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => handleRemoveManualInvoiceItem(idx)}
                  disabled={manualInvoiceForm.items.length === 1}
                  className="justify-self-start rounded-lg p-2 text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 sm:col-span-1 cursor-pointer"
                  title="Remove item"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </section>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Delivery Charge (₹)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={manualInvoiceForm.deliveryCharge}
                onChange={(e) => setManualInvoiceForm({ ...manualInvoiceForm, deliveryCharge: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Tax Rate (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={manualInvoiceForm.taxRate}
                onChange={(e) => setManualInvoiceForm({ ...manualInvoiceForm, taxRate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Payment Terms</span>
              <input
                value={manualInvoiceForm.paymentTerms}
                onChange={(e) => setManualInvoiceForm({ ...manualInvoiceForm, paymentTerms: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Delivery Terms</span>
              <input
                value={manualInvoiceForm.deliveryTerms}
                onChange={(e) => setManualInvoiceForm({ ...manualInvoiceForm, deliveryTerms: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-bold text-slate-700">Notes</span>
            <textarea
              rows="2"
              value={manualInvoiceForm.notes}
              onChange={(e) => setManualInvoiceForm({ ...manualInvoiceForm, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </label>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsManualInvoiceModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingManualInvoice} className="bg-emerald-600 hover:bg-emerald-700 text-white font-black">
              {savingManualInvoice ? <Spinner size="xs" /> : <Receipt className="mr-1.5 h-4 w-4" />}
              Generate Manual Invoice
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Upload Modal */}
      <Modal
        isOpen={Boolean(editingUpload)}
        onClose={() => setEditingUpload(null)}
        title="EDIT UPLOADED IMAGE DETAILS"
        maxWidth="max-w-md"
        zIndexClass="z-[250]"
      >
        <form onSubmit={handleSaveUploadEdit} className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">Status</label>
            <select
              value={uploadEditForm.status}
              onChange={(e) => setUploadEditForm({ ...uploadEditForm, status: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold"
            >
              <option value="pending">Pending</option>
              <option value="reviewed">Reviewed</option>
              <option value="quoted">Quoted</option>
              <option value="approved">Approved</option>
              <option value="completed">Completed</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">Quoted Amount (₹)</label>
            <input
              type="number"
              min="0"
              value={uploadEditForm.quotedAmount}
              onChange={(e) => setUploadEditForm({ ...uploadEditForm, quotedAmount: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">Admin Notes</label>
            <textarea
              rows={3}
              value={uploadEditForm.adminNotes}
              onChange={(e) => setUploadEditForm({ ...uploadEditForm, adminNotes: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setEditingUpload(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={savingUploadEdit}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* EDIT QUOTATION / INVOICE MODAL (Requirement 6) */}
      <EditQuotationModal
        isOpen={isEditModalOpen}
        quotation={editingQuotation}
        mode={editMode}
        onClose={() => setIsEditModalOpen(false)}
        onSaved={handleQuotationSaved}
      />

      {/* ADMIN MANUAL CREATE QUOTATION MODAL (Requirement 11) */}
      {isCreateModalOpen && (
        <Modal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          title="CREATE OFFICIAL B2B QUOTATION (ADMIN MANUAL)"
          maxWidth="max-w-3xl"
        >
          <form onSubmit={handleCreateQuotationSubmit} className="space-y-4 text-xs">
            {/* Customer Type Selector */}
            <div className="flex items-center gap-4 border-b border-slate-200 pb-3">
              <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                <input
                  type="radio"
                  name="custType"
                  value="new"
                  checked={createFormData.customerType === 'new'}
                  onChange={() => setCreateFormData({ ...createFormData, customerType: 'new' })}
                />
                <span>New / Unregistered Customer</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                <input
                  type="radio"
                  name="custType"
                  value="existing"
                  checked={createFormData.customerType === 'existing'}
                  onChange={() => setCreateFormData({ ...createFormData, customerType: 'existing' })}
                />
                <span>Select from Customer Directory</span>
              </label>
            </div>

            {/* Existing Customer Dropdown */}
            {createFormData.customerType === 'existing' && (
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Select Registered Customer</label>
                <select
                  value={createFormData.customerId}
                  onChange={(e) => handleSelectCustomerForCreate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                >
                  <option value="">-- Choose Customer --</option>
                  {existingCustomers.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} {c.companyName ? `(${c.companyName})` : ''} - {c.phone}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Customer Contact Details */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Customer Name *</label>
                <input
                  type="text"
                  required
                  value={createFormData.name}
                  onChange={(e) => setCreateFormData({ ...createFormData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                  placeholder="e.g. Ramesh Kumar"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Phone Number *</label>
                <input
                  type="text"
                  required
                  value={createFormData.phone}
                  onChange={(e) => setCreateFormData({ ...createFormData, phone: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                  placeholder="e.g. 9876543210"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Email Address (For PDF dispatch)</label>
                <input
                  type="email"
                  value={createFormData.email}
                  onChange={(e) => setCreateFormData({ ...createFormData, email: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                  placeholder="e.g. client@balajimills.com"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Company Name</label>
                <input
                  type="text"
                  value={createFormData.companyName}
                  onChange={(e) => setCreateFormData({ ...createFormData, companyName: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                  placeholder="e.g. Balaji Mills Pvt Ltd"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Delivery City / Hub</label>
                <input
                  type="text"
                  value={createFormData.deliveryLocation}
                  onChange={(e) => setCreateFormData({ ...createFormData, deliveryLocation: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                  placeholder="e.g. Madurai"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Customer GSTIN</label>
                <input
                  type="text"
                  value={createFormData.gstin}
                  onChange={(e) => setCreateFormData({ ...createFormData, gstin: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                  placeholder="33AAAAA0000A1Z5"
                />
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-black text-navy uppercase tracking-wider text-xs">
                  Products to Quote
                </span>
                <button
                  type="button"
                  onClick={handleAddCreateItem}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Line Item</span>
                </button>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {createFormData.items.map((item, idx) => (
                  <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-3">
                      <label className="text-[10px] text-slate-500 font-bold block">Part #</label>
                      <input
                        type="text"
                        required
                        value={item.partNumber}
                        onChange={(e) => handleUpdateCreateItem(idx, 'partNumber', e.target.value)}
                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono text-xs"
                        placeholder="e.g. C-98"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="text-[10px] text-slate-500 font-bold block">Description</label>
                      <input
                        type="text"
                        required
                        value={item.name}
                        onChange={(e) => handleUpdateCreateItem(idx, 'name', e.target.value)}
                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs"
                        placeholder="e.g. PIX V-Belt"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[10px] text-slate-500 font-bold block">MRP (₹)</label>
                      <input
                        type="number"
                        value={item.mrp}
                        onChange={(e) => handleUpdateCreateItem(idx, 'mrp', e.target.value)}
                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono text-xs"
                      />
                    </div>
                    <div className="col-span-1">
                      <label className="text-[10px] text-slate-500 font-bold block">Disc%</label>
                      <input
                        type="number"
                        value={item.discountPercentage}
                        onChange={(e) => handleUpdateCreateItem(idx, 'discountPercentage', e.target.value)}
                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono text-xs"
                      />
                    </div>
                    <div className="col-span-1">
                      <label className="text-[10px] text-slate-500 font-bold block">Qty</label>
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => handleUpdateCreateItem(idx, 'quantity', e.target.value)}
                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono text-xs"
                      />
                    </div>
                    <div className="col-span-1 text-right">
                      <label className="text-[10px] text-slate-500 font-bold block">Amount</label>
                      <span className="font-mono font-bold text-xs text-navy">₹{item.amount}</span>
                    </div>
                    <div className="col-span-1 text-center">
                      {createFormData.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCreateItem(idx)}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Email Dispatch Checkbox (Requirement 11) */}
            <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer font-bold text-amber-950">
                <input
                  type="checkbox"
                  checked={createFormData.sendEmailAfterCreate}
                  onChange={(e) => setCreateFormData({ ...createFormData, sendEmailAfterCreate: e.target.checked })}
                  className="rounded text-amber-600"
                />
                <span>Attach quotation as PDF and email directly to customer upon creation</span>
              </label>
              <span className="text-[10px] text-amber-800 font-semibold">
                Sent from balumuniandassociates@gmail.com
              </span>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="accent"
                size="sm"
                isLoading={creatingQuotation}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black shadow-md"
              >
                Create Official Quotation
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* APPROVE MODAL */}
      <Modal
        isOpen={isApproveModalOpen}
        onClose={() => setIsApproveModalOpen(false)}
        title={`APPROVE QUOTATION: ${formatQuotationNumber(selectedQuotation)}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleApproveSubmit} className="space-y-4 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border space-y-1">
            <p className="font-bold text-navy">{selectedQuotation?.name} ({selectedQuotation?.companyName || 'Individual'})</p>
            <p className="text-secondaryText">Part: {selectedQuotation?.partNumber} • Qty: {selectedQuotation?.quantity} Units</p>
            <p className="text-secondaryText">Target Price Submitted: ₹{selectedQuotation?.targetPrice || 'Market Best'}</p>
          </div>

          <div className="space-y-1">
            <label className="block font-bold text-slate-700">Official Approved Unit Price (₹)</label>
            <input
              type="number"
              min="1"
              required
              value={approvedPrice}
              onChange={(e) => setApprovedPrice(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl font-mono text-base font-black text-navy bg-slate-50"
            />
          </div>

          <div className="space-y-1">
            <label className="block font-bold text-slate-700">Message to Customer (included in email & notification)</label>
            <textarea
              rows={3}
              value={replyMessage}
              onChange={(e) => setReplyMessage(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-xl bg-slate-50"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsApproveModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="accent"
              size="sm"
              isLoading={approving}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              Confirm Approval & Email PDF
            </Button>
          </div>
        </form>
      </Modal>

      {/* REJECT MODAL */}
      <Modal
        isOpen={isRejectModalOpen}
        onClose={() => setIsRejectModalOpen(false)}
        title="REJECT QUOTATION REQUEST"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleRejectSubmit} className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="block font-bold text-slate-700">Rejection Reason</label>
            <textarea
              rows={3}
              required
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-xl bg-slate-50"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsRejectModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              isLoading={rejecting}
            >
              Confirm Rejection
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
