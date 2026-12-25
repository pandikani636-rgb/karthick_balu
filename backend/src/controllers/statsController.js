import { Booking } from '../models/Booking.js';
import { Payment } from '../models/Payment.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';
import { ContactEnquiry } from '../models/ContactEnquiry.js';
import { UserImageUpload } from '../models/UserImageUpload.js';
import { PurchaseRecord } from '../models/PurchaseRecord.js';
import { ENQUIRY_STATUS, BOOKING_STATUS, PAYMENT_STATUS, ROLES } from '../config/constants.js';
import * as XLSX from 'xlsx';

const getIsoWeekRange = (isoWeekStr) => {
  const m = String(isoWeekStr || '').match(/^(\d{4})-W(\d{2})$/i);
  if (!m) return null;
  const year = parseInt(m[1], 10);
  const week = parseInt(m[2], 10);
  if (!year || !week || week < 1 || week > 53) return null;
  // ISO week 1 always contains Jan 4
  const jan4 = new Date(year, 0, 4);
  const dayOfWeek = jan4.getDay() || 7; // Mon=1..Sun=7
  const week1Monday = new Date(jan4);
  week1Monday.setDate(jan4.getDate() - dayOfWeek + 1);
  const start = new Date(week1Monday);
  start.setDate(week1Monday.getDate() + (week - 1) * 7);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return { start, end };
};

export const getDashboardOverview = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const dateFilter = {};
    if (startDate || endDate) {
      dateFilter.createdAt = {};
      if (startDate) dateFilter.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        dateFilter.createdAt.$lte = end;
      }
    }

    // Parallel aggregate lookups
    const [
      totalCustomers,
      totalServices,
      activeServices,
      totalBookings,
      pendingBookings,
      confirmedBookings,
      inProgressBookings,
      completedBookings,
      cancelledBookings,
      totalEnquiries,
      totalQuotations,
      revenueStats,
      recentBookings,
      recentCustomers,
      recentEnquiries,
    ] = await Promise.all([
      User.countDocuments({ role: ROLES.CUSTOMER }),
      Service.countDocuments(),
      Service.countDocuments({ isActive: true }),
      Booking.countDocuments(dateFilter),
      Booking.countDocuments({ ...dateFilter, status: BOOKING_STATUS.PENDING }),
      Booking.countDocuments({ ...dateFilter, status: BOOKING_STATUS.CONFIRMED }),
      Booking.countDocuments({ ...dateFilter, status: BOOKING_STATUS.IN_PROGRESS }),
      Booking.countDocuments({ ...dateFilter, status: BOOKING_STATUS.COMPLETED }),
      Booking.countDocuments({ ...dateFilter, status: BOOKING_STATUS.CANCELLED }),
      ContactEnquiry.countDocuments(dateFilter),
      ContactEnquiry.countDocuments({ ...dateFilter, enquiryType: { $in: ['rfq', 'bulk_order'] } }),
      Payment.aggregate([
        {
          $match: {
            ...dateFilter,
            status: { $in: [PAYMENT_STATUS.PAID, PAYMENT_STATUS.PENDING, PAYMENT_STATUS.REFUNDED] },
          },
        },
        {
          $group: {
            _id: '$status',
            totalAmount: { $sum: '$amount' },
            refundTotal: { $sum: '$refundAmount' },
            count: { $sum: 1 },
          },
        },
      ]),
      Booking.find(dateFilter)
        .populate('customer', 'name email avatar')
        .populate('service', 'name slug')
        .sort({ createdAt: -1 })
        .limit(5),
      User.find({ role: ROLES.CUSTOMER })
        .select('name email phone avatar createdAt')
        .sort({ createdAt: -1 })
        .limit(5),
      ContactEnquiry.find().sort({ createdAt: -1 }).limit(5),
    ]);

    let totalRevenue = 0;
    let pendingPaymentAmount = 0;
    let totalRefunds = 0;

    revenueStats.forEach((stat) => {
      if (stat._id === PAYMENT_STATUS.PAID) {
        totalRevenue = stat.totalAmount;
      } else if (stat._id === PAYMENT_STATUS.PENDING) {
        pendingPaymentAmount = stat.totalAmount;
      } else if (stat._id === PAYMENT_STATUS.REFUNDED) {
        totalRefunds = stat.refundTotal || stat.totalAmount;
      }
    });

    res.json({
      success: true,
      data: {
        summary: {
          totalCustomers,
          totalServices,
          activeServices,
          totalBookings,
          pendingBookings,
          confirmedBookings,
          inProgressBookings,
          completedBookings,
          cancelledBookings,
          totalRevenue,
          pendingPaymentAmount,
          totalRefunds,
          totalEnquiries,
          totalQuotations,
        },
        recentBookings,
        recentCustomers,
        recentEnquiries,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getRevenueAndBookingCharts = async (req, res, next) => {
  try {
    // Last 6 months aggregated data
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const [
      monthlyRevenue,
      serviceDistribution,
      bookingStatusDistribution,
      monthlyEnquiries,
      enquiryStatusCounts,
      enquiryTypeAgg,
      totalEnquiriesAllTime,
      productEnquiryAgg,
    ] = await Promise.all([
      Payment.aggregate([
        {
          $match: {
            status: PAYMENT_STATUS.PAID,
            createdAt: { $gte: sixMonthsAgo },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' },
            },
            revenue: { $sum: '$amount' },
            transactions: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      Booking.aggregate([
        {
          $group: {
            _id: '$serviceSnapshot.name',
            count: { $sum: 1 },
            revenue: { $sum: '$totalAmount' },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 6 },
      ]),
      Booking.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
      // 1. Monthly Enquiries Received (For Line Chart)
      ContactEnquiry.aggregate([
        {
          $match: {
            createdAt: { $gte: sixMonthsAgo },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      // 2. Enquiry Status (Completed vs Pending Circle Chart)
      ContactEnquiry.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
      // 2b. All 5 Existing Enquiry Categories Breakdown (Real DB Counts)
      ContactEnquiry.aggregate([
        {
          $group: {
            _id: { $ifNull: ['$enquiryType', 'general'] },
            count: { $sum: 1 },
          },
        },
      ]),
      ContactEnquiry.countDocuments(),
      // 3. Enquiry Product / Make Breakdown
      ContactEnquiry.aggregate([
        {
          $group: {
            _id: {
              $cond: [
                { $and: [{ $ne: ['$brand', null] }, { $ne: ['$brand', ''] }] },
                '$brand',
                'PIX Belts',
              ],
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
    ]);

    // Format months for friendly rendering in Recharts
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    // Build a consistent 6-month timeline array
    const timelineSlots = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      const label = `${monthNames[m - 1]} ${y}`;

      const revMatch = monthlyRevenue.find((r) => r._id.year === y && r._id.month === m);
      const enqMatch = monthlyEnquiries.find((e) => e._id.year === y && e._id.month === m);

      timelineSlots.push({
        name: label,
        year: y,
        month: m,
        revenue: revMatch ? Math.round(revMatch.revenue) : 0,
        orders: revMatch ? revMatch.transactions : 0,
        enquiries: enqMatch ? enqMatch.count : 0,
      });
    }

    // Process Enquiry Completed vs Pending Circle Chart
    let completedEnquiriesCount = 0;
    let pendingEnquiriesCount = 0;
    (enquiryStatusCounts || []).forEach((item) => {
      const st = item._id;
      if (st === ENQUIRY_STATUS.RESOLVED || st === ENQUIRY_STATUS.CLOSED || st === ENQUIRY_STATUS.APPROVED) {
        completedEnquiriesCount += item.count;
      } else {
        pendingEnquiriesCount += item.count;
      }
    });

    const enquiryCompletionCircle = [
      { name: 'Completed Enquiries', value: completedEnquiriesCount, color: '#10B981' },
      { name: 'Pending / In Progress', value: pendingEnquiriesCount, color: '#F59E0B' },
    ];

    // Unique Distinct Colors for Products / Makes in Circle Chart
    const PRODUCT_BRAND_COLORS = {
      PIX: '#F59E0B',
      'PIX Belts': '#F59E0B',
      Fenner: '#EF4444',
      'Fenner Belts': '#EF4444',
      NBC: '#10B981',
      'NBC Bearings': '#10B981',
      SKF: '#3B82F6',
      'SKF Bearings': '#3B82F6',
      Timken: '#F97316',
      'Timken Bearings': '#F97316',
      HCH: '#06B6D4',
      'HCH Bearings': '#06B6D4',
      Diamond: '#8B5CF6',
      'Diamond Chains': '#8B5CF6',
      Siemens: '#EC4899',
      'Siemens Motors': '#EC4899',
      ABB: '#14B8A6',
    };
    const COLOR_PALETTE = ['#F59E0B', '#EF4444', '#10B981', '#3B82F6', '#F97316', '#06B6D4', '#8B5CF6', '#EC4899', '#14B8A6'];

    // Build strictly real DB counts for all 5 existing enquiry categories
    const ENQUIRY_CATEGORY_DEFS = [
      { key: 'general', name: 'General Enquiry', color: '#2563EB' },
      { key: 'rfq', name: 'Quotation (RFQ)', color: '#F59E0B' },
      { key: 'bulk_order', name: 'Bulk Order', color: '#F97316' },
      { key: 'ticket_booking', name: 'Ticket Booking', color: '#10B981' },
      { key: 'travel_booking', name: 'Travel Booking', color: '#8B5CF6' },
    ];
    const typeCountMap = new Map(
      (enquiryTypeAgg || []).map((item) => [String(item._id || 'general'), Number(item.count) || 0])
    );
    const enquiryCategoryDistribution = ENQUIRY_CATEGORY_DEFS.map((cat) => ({
      key: cat.key,
      name: cat.name,
      count: typeCountMap.get(cat.key) || 0,
      value: typeCountMap.get(cat.key) || 0,
      color: cat.color,
    }));

    let productEnquiryDistribution = (productEnquiryAgg || []).map((item, idx) => {
      const brandKey = item._id || 'General';
      const color = PRODUCT_BRAND_COLORS[brandKey] || COLOR_PALETTE[idx % COLOR_PALETTE.length];
      return {
        name: brandKey,
        value: item.count,
        color,
      };
    });

    res.json({
      success: true,
      data: {
        monthlyRevenue: timelineSlots,
        monthlyEnquiries: timelineSlots.map((t) => ({ name: t.name, enquiries: t.enquiries })),
        serviceDistribution: serviceDistribution.map((item) => ({
          name: item._id || 'Unspecified Service',
          value: item.count,
          revenue: Math.round(item.revenue),
        })),
        bookingStatusDistribution: bookingStatusDistribution.map((item) => ({
          status: item._id,
          count: item.count,
        })),
        enquiryCompletionCircle,
        enquiryCategoryDistribution,
        totalEnquiriesAllTime: Number(totalEnquiriesAllTime) || 0,
        productEnquiryDistribution,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const exportBookingsCSV = async (req, res, next) => {
  try {
    const bookings = await Booking.find()
      .populate('customer', 'name email phone')
      .sort({ createdAt: -1 });

    const rows = bookings.map((b) => ({
      BookingNumber: b.bookingNumber,
      CustomerName: b.customer?.name || 'N/A',
      CustomerEmail: b.customer?.email || 'N/A',
      CustomerPhone: b.customer?.phone || 'N/A',
      Service: b.serviceSnapshot?.name || 'N/A',
      Package: b.packageSnapshot?.name || 'N/A',
      TotalAmount: b.totalAmount,
      TaxAmount: b.taxAmount,
      Status: b.status,
      PaymentStatus: b.paymentStatus,
      Date: b.createdAt.toISOString().slice(0, 10),
    }));

    // CSV header
    const headers = Object.keys(rows[0] || {}).join(',');
    const csvContent = rows
      .map((row) =>
        Object.values(row)
          .map((val) => `"${String(val).replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');

    res.header('Content-Type', 'text/csv');
    res.attachment(`Bookings_Export_${Date.now()}.csv`);
    res.send(`${headers}\n${csvContent}`);
  } catch (error) {
    next(error);
  }
};

/**
 * Dynamic Report Generation System
 * Generates comprehensive multi-module reports with accurate totals in JSON, Excel (.xlsx), and printable formats.
 */
export const generateDynamicReport = async (req, res, next) => {
  try {
    const {
      reportType = 'comprehensive',
      modules = ['purchases', 'orders', 'payments', 'quotations', 'customers', 'uploads'],
      dateRange = 'all',
      selectedDate,
      selectedWeek,
      selectedMonth,
      startDate,
      endDate,
      status = 'all',
      format = 'json',
    } = req.body;

    // Build Date Filter (supports exact Day, Week, Month, Year, Total, and Custom range)
    const dateQuery = {};
    const purchaseDateQuery = {};
    const now = new Date();
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    let periodLabel = 'Total Report (All Time)';
    let rangeStart = null;
    let rangeEnd = null;

    if (dateRange === 'daily' || dateRange === 'today') {
      const target = selectedDate ? new Date(`${selectedDate}T00:00:00`) : now;
      if (!Number.isNaN(target.getTime())) {
        rangeStart = new Date(target.getFullYear(), target.getMonth(), target.getDate(), 0, 0, 0, 0);
        rangeEnd = new Date(target.getFullYear(), target.getMonth(), target.getDate(), 23, 59, 59, 999);
        periodLabel = `Daily Report (${rangeStart.toLocaleDateString('en-IN')})`;
      }
    } else if (dateRange === 'weekly' || dateRange === 'last7days') {
      const isoRange = getIsoWeekRange(selectedWeek);
      if (isoRange) {
        rangeStart = isoRange.start;
        rangeEnd = isoRange.end;
      } else {
        rangeStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
        rangeEnd = todayEnd;
      }
      periodLabel = `Weekly Report (${rangeStart.toLocaleDateString('en-IN')} - ${rangeEnd.toLocaleDateString('en-IN')})`;
    } else if (dateRange === 'monthly' || dateRange === 'thisMonth') {
      const monthMatch = String(selectedMonth || '').match(/^(\d{4})-(\d{2})$/);
      const yr = monthMatch ? parseInt(monthMatch[1], 10) : now.getFullYear();
      const mo = monthMatch ? parseInt(monthMatch[2], 10) - 1 : now.getMonth();
      rangeStart = new Date(yr, mo, 1, 0, 0, 0, 0);
      rangeEnd = new Date(yr, mo + 1, 0, 23, 59, 59, 999);
      periodLabel = `Monthly Report (${rangeStart.toLocaleString('en-IN', { month: 'long', year: 'numeric' })})`;
    } else if (dateRange === 'last30days') {
      rangeStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      rangeEnd = todayEnd;
      periodLabel = 'Last 30 Days Report';
    } else if (dateRange === 'annually' || dateRange === 'yearly' || dateRange === 'thisYear') {
      rangeStart = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      rangeEnd = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
      periodLabel = `Annual Report (${now.getFullYear()})`;
    } else if (dateRange === 'total' || dateRange === 'all') {
      periodLabel = 'Total Report (All Time)';
    } else if (startDate || endDate) {
      if (startDate) {
        rangeStart = new Date(startDate);
        rangeStart.setHours(0, 0, 0, 0);
      }
      if (endDate) {
        rangeEnd = new Date(endDate);
        rangeEnd.setHours(23, 59, 59, 999);
      }
      periodLabel = `Custom Report (${startDate || 'Start'} to ${endDate || 'Now'})`;
    }

    if (rangeStart || rangeEnd) {
      dateQuery.createdAt = {};
      purchaseDateQuery.purchaseDate = {};
      if (rangeStart) {
        dateQuery.createdAt.$gte = rangeStart;
        purchaseDateQuery.purchaseDate.$gte = rangeStart;
      }
      if (rangeEnd) {
        dateQuery.createdAt.$lte = rangeEnd;
        purchaseDateQuery.purchaseDate.$lte = rangeEnd;
      }
    }

    const reportData = {
      generatedAt: new Date().toISOString(),
      reportType,
      dateRange,
      periodLabel,
      modulesIncluded: modules,
      summary: {},
      purchases: [],
      orders: [],
      payments: [],
      quotations: [],
      customers: [],
      uploads: [],
    };

    // 0. Purchases Module (Purchase Management Records)
    if (modules.includes('purchases') || reportType === 'purchases' || reportType === 'comprehensive') {
      const pQuery = { ...purchaseDateQuery };
      if (status && status !== 'all') {
        if (['confirmed', 'completed'].includes(status)) pQuery.paymentStatus = 'Paid';
        else if (status === 'pending') pQuery.paymentStatus = { $in: ['Pending', 'Partial'] };
      }

      const purchases = await PurchaseRecord.find(pQuery).sort({ purchaseDate: -1, createdAt: -1 });
      let grossSpend = 0;
      let totalDiscount = 0;
      let totalSpend = 0;
      let totalQty = 0;
      let paidAmount = 0;
      let pendingAmount = 0;

      reportData.purchases = purchases.map((p) => {
        const qty = Number(p.quantity) || 0;
        const unitPrice = Number(p.unitPrice) || 0;
        const gross = Number(p.grossAmount) || qty * unitPrice;
        const discPct = Number(p.discountPercentage) || 0;
        const discAmt = Number(p.discountAmount) || 0;
        const finalAmt = Number(p.totalPrice) || 0;

        totalQty += qty;
        grossSpend += gross;
        totalDiscount += discAmt;
        totalSpend += finalAmt;
        if (p.paymentStatus === 'Paid') paidAmount += finalAmt;
        else pendingAmount += finalAmt;

        return {
          productName: p.productName,
          companyName: p.companyName || '—',
          productCategory: p.productCategory || '—',
          brand: p.brand || '—',
          partNumber: p.partNumber || '—',
          quantity: qty,
          unit: p.unit || 'NOS',
          unitPrice,
          grossAmount: gross,
          discountPercentage: discPct,
          discountAmount: discAmt,
          totalPrice: finalAmt,
          supplierName: p.supplierName || '—',
          invoiceNumber: p.invoiceNumber || '—',
          paymentStatus: p.paymentStatus || 'Paid',
          paymentMode: p.paymentMode || '—',
          date: (p.purchaseDate || p.createdAt).toISOString().slice(0, 10),
        };
      });

      reportData.summary.purchases = {
        totalRecords: purchases.length,
        totalQuantity: totalQty,
        grossSpend: Math.round(grossSpend * 100) / 100,
        totalDiscount: Math.round(totalDiscount * 100) / 100,
        totalSpend: Math.round(totalSpend * 100) / 100,
        paidAmount: Math.round(paidAmount * 100) / 100,
        pendingAmount: Math.round(pendingAmount * 100) / 100,
      };
    }

    // 1. Orders & Bookings Module
    if (modules.includes('orders') || reportType === 'orders' || reportType === 'comprehensive') {
      const bookingQuery = { ...dateQuery };
      if (status && status !== 'all') {
        bookingQuery.status = status;
      }

      const bookings = await Booking.find(bookingQuery)
        .populate('customer', 'name email phone')
        .sort({ createdAt: -1 });

      let grossAmount = 0;
      let totalTax = 0;
      let confirmedCount = 0;
      let pendingCount = 0;

      reportData.orders = bookings.map((b) => {
        grossAmount += b.totalAmount || 0;
        totalTax += b.taxAmount || 0;
        if (b.status === BOOKING_STATUS.CONFIRMED || b.status === BOOKING_STATUS.COMPLETED) {
          confirmedCount++;
        } else if (b.status === BOOKING_STATUS.PENDING) {
          pendingCount++;
        }

        return {
          bookingNumber: b.bookingNumber,
          customerName: b.customer?.name || 'N/A',
          customerEmail: b.customer?.email || 'N/A',
          customerPhone: b.customer?.phone || 'N/A',
          serviceName: b.serviceSnapshot?.name || 'N/A',
          packageName: b.packageSnapshot?.name || 'N/A',
          baseAmount: b.baseAmount || 0,
          newUserSurcharge: b.newUserSurcharge || 0,
          discountAmount: b.coupon?.discountAmount || 0,
          taxAmount: b.taxAmount || 0,
          totalAmount: b.totalAmount || 0,
          status: b.status,
          paymentStatus: b.paymentStatus,
          date: b.createdAt.toISOString().slice(0, 10),
        };
      });

      reportData.summary.orders = {
        totalOrders: bookings.length,
        confirmedOrders: confirmedCount,
        pendingOrders: pendingCount,
        grossOrderValue: Math.round(grossAmount * 100) / 100,
        totalTaxCollected: Math.round(totalTax * 100) / 100,
      };
    }

    // 2. Financial & Payments Module
    if (modules.includes('payments') || reportType === 'financial' || reportType === 'comprehensive') {
      const paymentQuery = { ...dateQuery };
      const payments = await Payment.find(paymentQuery)
        .populate('customer', 'name email')
        .populate('booking', 'bookingNumber')
        .sort({ createdAt: -1 });

      let settledRevenue = 0;
      let pendingAmount = 0;
      let refundAmount = 0;

      reportData.payments = payments.map((p) => {
        if (p.status === PAYMENT_STATUS.PAID) settledRevenue += p.amount || 0;
        else if (p.status === PAYMENT_STATUS.PENDING) pendingAmount += p.amount || 0;
        else if (p.status === PAYMENT_STATUS.REFUNDED) refundAmount += p.refundAmount || p.amount || 0;

        return {
          paymentId: p._id,
          transactionId: p.transactionId,
          bookingNumber: p.booking?.bookingNumber || 'N/A',
          customerName: p.customer?.name || 'N/A',
          amount: p.amount || 0,
          status: p.status,
          provider: p.provider,
          paymentMethod: p.paymentMethod || 'Online',
          date: p.createdAt.toISOString().slice(0, 10),
        };
      });

      reportData.summary.financial = {
        totalTransactions: payments.length,
        settledRevenue: Math.round(settledRevenue * 100) / 100,
        pendingPayments: Math.round(pendingAmount * 100) / 100,
        totalRefunds: Math.round(refundAmount * 100) / 100,
      };
    }

    // 3. Quotations & RFQs Module
    if (modules.includes('quotations') || reportType === 'quotations' || reportType === 'comprehensive') {
      const qQuery = { ...dateQuery, enquiryType: { $in: ['rfq', 'bulk_order'] } };
      if (status && status !== 'all') {
        qQuery.status = status;
      }

      const quotations = await ContactEnquiry.find(qQuery).sort({ createdAt: -1 });

      let approvedCount = 0;
      let totalQuotedValue = 0;

      reportData.quotations = quotations.map((q) => {
        if (q.status === 'approved') approvedCount++;
        totalQuotedValue += q.approvedPrice || q.targetPrice || 0;

        return {
          quotationNumber: q.quotationNumber || 'N/A',
          clientName: q.name,
          email: q.email,
          phone: q.phone,
          companyName: q.companyName || 'N/A',
          gstin: q.gstin || 'N/A',
          partNumbers: q.partNumber || q.subject,
          brand: q.brand || 'Multi-brand',
          quantity: q.quantity || 1,
          targetPrice: q.targetPrice || 0,
          approvedPrice: q.approvedPrice || 0,
          status: q.status,
          date: q.createdAt.toISOString().slice(0, 10),
        };
      });

      reportData.summary.quotations = {
        totalRequests: quotations.length,
        approvedQuotations: approvedCount,
        pipelineValue: Math.round(totalQuotedValue * 100) / 100,
      };
    }

    // 4. Customers & Rates Module
    if (modules.includes('customers') || reportType === 'customers' || reportType === 'comprehensive') {
      const customers = await User.find({ role: ROLES.CUSTOMER, ...dateQuery }).sort({ createdAt: -1 });

      let newUsersCount = 0;
      let existingStandardCount = 0;

      reportData.customers = customers.map((c) => {
        const isNew = Boolean(c.isNewUser || c.pricingTier === 'new_user');
        if (isNew) newUsersCount++;
        else existingStandardCount++;

        return {
          customerId: c._id,
          name: c.name,
          email: c.email,
          phone: c.phone || 'N/A',
          city: c.address?.city || 'Not provided',
          pricingTier: c.pricingTier || (isNew ? 'new_user' : 'existing_standard'),
          assignedRateLabel: isNew ? `New User (+${c.markupPercentage ?? 5}%)` : 'Existing Standard (0% Extra)',
          markupPercentage: isNew ? (c.markupPercentage ?? 5) : 0,
          status: c.isActive ? 'Active' : 'Inactive',
          joinedDate: c.createdAt.toISOString().slice(0, 10),
        };
      });

      reportData.summary.customers = {
        totalCustomers: customers.length,
        newUsersOnboardingRate: newUsersCount,
        existingStandardRate: existingStandardCount,
      };
    }

    // 5. Uploaded Images Module
    if (modules.includes('uploads') || reportType === 'uploads' || reportType === 'comprehensive') {
      const uploads = await UserImageUpload.find(dateQuery).sort({ createdAt: -1 });

      reportData.uploads = uploads.map((u) => ({
        uploadId: u._id,
        customerName: u.customerName,
        customerEmail: u.customerEmail,
        customerPhone: u.customerPhone,
        city: u.city || 'Not specified',
        fileName: u.originalFileName,
        resolution: `${u.dimensions?.width}x${u.dimensions?.height} (${u.dimensions?.megapixels} MP)`,
        status: u.status,
        date: u.createdAt.toISOString().slice(0, 10),
      }));

      reportData.summary.uploads = {
        totalUploadedImages: uploads.length,
      };
    }

    // Export Excel Workbook if requested
    if (format === 'excel') {
      const wb = XLSX.utils.book_new();

      // Executive Summary Sheet
      const summaryRows = [
        ['BALUMUNI & ASSOCIATES - EXECUTIVE BUSINESS AUDIT REPORT'],
        ['Generated Date', new Date().toLocaleString()],
        ['Report Period', periodLabel],
        ['Report Type', reportType.toUpperCase()],
        ['Date Range', dateRange],
        [''],
        ['METRIC', 'VALUE'],
      ];

      if (reportData.summary.purchases) {
        summaryRows.push(['Total Purchase Entries', reportData.summary.purchases.totalRecords]);
        summaryRows.push(['Total Purchase Units', reportData.summary.purchases.totalQuantity]);
        summaryRows.push(['Purchase Gross Spend (INR)', reportData.summary.purchases.grossSpend]);
        summaryRows.push(['Purchase Discounts (INR)', reportData.summary.purchases.totalDiscount]);
        summaryRows.push(['Final Purchase Spend (INR)', reportData.summary.purchases.totalSpend]);
      }
      if (reportData.summary.orders) {
        summaryRows.push(['Total Bookings / Orders', reportData.summary.orders.totalOrders]);
        summaryRows.push(['Confirmed Active Orders', reportData.summary.orders.confirmedOrders]);
        summaryRows.push(['Gross Order Volume (INR)', reportData.summary.orders.grossOrderValue]);
        summaryRows.push(['GST Tax Collected (INR)', reportData.summary.orders.totalTaxCollected]);
      }
      if (reportData.summary.financial) {
        summaryRows.push(['Net Settled Revenue (INR)', reportData.summary.financial.settledRevenue]);
        summaryRows.push(['Pending Settlements (INR)', reportData.summary.financial.pendingPayments]);
      }
      if (reportData.summary.quotations) {
        summaryRows.push(['Total Quotation Inquiries', reportData.summary.quotations.totalRequests]);
        summaryRows.push(['Approved Quotations', reportData.summary.quotations.approvedQuotations]);
      }
      if (reportData.summary.customers) {
        summaryRows.push(['Total Customer Accounts', reportData.summary.customers.totalCustomers]);
        summaryRows.push(['New Users Assigned Rate (+5%)', reportData.summary.customers.newUsersOnboardingRate]);
        summaryRows.push(['Existing Standard Clients (0%)', reportData.summary.customers.existingStandardRate]);
      }

      const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
      XLSX.utils.book_append_sheet(wb, wsSummary, 'Executive Summary');

      if (reportData.purchases.length > 0) {
        const wsPurchases = XLSX.utils.json_to_sheet(reportData.purchases);
        XLSX.utils.book_append_sheet(wb, wsPurchases, 'Purchases');
      }

      if (reportData.orders.length > 0) {
        const wsOrders = XLSX.utils.json_to_sheet(reportData.orders);
        XLSX.utils.book_append_sheet(wb, wsOrders, 'Orders & Bookings');
      }

      if (reportData.payments.length > 0) {
        const wsPayments = XLSX.utils.json_to_sheet(reportData.payments);
        XLSX.utils.book_append_sheet(wb, wsPayments, 'Financial Ledger');
      }

      if (reportData.quotations.length > 0) {
        const wsQuotations = XLSX.utils.json_to_sheet(reportData.quotations);
        XLSX.utils.book_append_sheet(wb, wsQuotations, 'Quotations');
      }

      if (reportData.customers.length > 0) {
        const wsCustomers = XLSX.utils.json_to_sheet(reportData.customers);
        XLSX.utils.book_append_sheet(wb, wsCustomers, 'Customer Rates');
      }

      if (reportData.uploads.length > 0) {
        const wsUploads = XLSX.utils.json_to_sheet(reportData.uploads);
        XLSX.utils.book_append_sheet(wb, wsUploads, 'Uploaded Images');
      }

      const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=Balumuni_Report_${Date.now()}.xlsx`);
      return res.send(excelBuffer);
    }

    // Default JSON response
    res.json({
      success: true,
      data: reportData,
    });
  } catch (error) {
    next(error);
  }
};
