import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Eye,
  FileText,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  CheckCircle,
} from 'lucide-react';
import { bookingService } from '../../services/bookingService';
import { formatCurrency, formatDate, getStatusBadgeClass } from '../../utils/formatters';
import { Button } from '../../components/common/Button';
import { Spinner } from '../../components/common/Spinner';
import { Modal } from '../../components/common/Modal';
import { BalumuniInvoice } from '../../components/common/BalumuniInvoice';
import { showConfirmDialog, showSuccessAlert, showErrorAlert, showToast } from '../../utils/alerts';
import { getProductImageUrl } from '../../utils/productImages';

export const MyBookingsPage = () => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [invoiceData, setInvoiceData] = useState(null);
  const [invoiceLoading, setInvoiceLoading] = useState(false);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const res = await bookingService.getMyBookings({
        status: filterStatus || undefined,
      });
      if (res.success) {
        setBookings(res.data || []);
      }
    } catch (err) {
      console.error('[Bookings Error]', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [filterStatus]);

  const handleCancelBooking = async (bookingId) => {
    const confirmed = await showConfirmDialog(
      'Cancel Booking?',
      'Are you sure you want to cancel this booking? Cancellations are subject to terms.'
    );
    if (!confirmed) return;

    try {
      const res = await bookingService.cancelBooking(bookingId, 'Customer requested cancellation via portal');
      if (res.success) {
        showSuccessAlert('Booking Cancelled', 'Your booking status has been updated to cancelled.');
        fetchBookings();
      }
    } catch (err) {
      showErrorAlert('Cancellation Failed', err.message);
    }
  };

  const handleViewInvoice = async (bookingId) => {
    setIsInvoiceModalOpen(true);
    setInvoiceLoading(true);
    try {
      const res = await bookingService.getInvoiceByBookingId(bookingId);
      if (res.success) {
        setInvoiceData(res.data);
      }
    } catch (err) {
      showErrorAlert('Invoice Error', err.message);
    } finally {
      setInvoiceLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {['', 'pending', 'confirmed', 'in_progress', 'completed', 'cancelled'].map((st) => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-smooth ${
                filterStatus === st
                  ? 'bg-navy text-accent shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st ? st.replace('_', ' ') : 'All Orders'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Link to="/customer/quotations">
            <button
              type="button"
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100 transition-smooth flex items-center gap-1.5 cursor-pointer"
            >
              <span>📋</span>
              <span>My Quotations &amp; RFQs</span>
            </button>
          </Link>
          <Link to="/services">
            <Button variant="accent" size="sm">
              + Book New Service
            </Button>
          </Link>
        </div>
      </div>

      {/* Bookings List */}
      {loading ? (
        <div className="py-20 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : bookings.length > 0 ? (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const statusClass = getStatusBadgeClass(booking.status);
            return (
              <div
                key={booking._id}
                className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs hover:shadow-md transition-smooth flex flex-col md:flex-row justify-between gap-6 items-start md:items-center"
              >
                {/* Left: Service details */}
                <div className="flex items-start gap-4">
                  <img
                    src={getProductImageUrl(booking.serviceSnapshot || booking.service)}
                    alt={booking.serviceSnapshot?.name || 'Industrial Component'}
                    className="w-16 h-16 md:w-20 md:h-20 rounded-2xl object-contain p-1 bg-white border border-slate-200 shrink-0"
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = getProductImageUrl({
                        ...(booking.serviceSnapshot || booking.service),
                        mainImage: null,
                        image: null,
                      });
                    }}
                  />
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-navy bg-lightBlue px-2 py-0.5 rounded">
                        #{booking.bookingNumber}
                      </span>
                      <span
                        className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${statusClass}`}
                      >
                        {booking.status.replace('_', ' ')}
                      </span>
                    </div>

                    <h3 className="font-bold text-base md:text-lg text-darkText">
                      {booking.serviceSnapshot?.name}
                    </h3>
                    <p className="text-xs text-secondaryText">
                      Package: <strong>{booking.packageSnapshot?.name}</strong> • Booked on {formatDate(booking.createdAt)}
                    </p>
                  </div>
                </div>

                {/* Right: Pricing & Actions */}
                <div className="flex flex-row md:flex-col items-center md:items-end justify-between w-full md:w-auto pt-4 md:pt-0 border-t md:border-t-0 border-slate-100 gap-4">
                  <div>
                    <p className="text-xs text-secondaryText text-right hidden md:block">
                      Total Paid Amount
                    </p>
                    <p className="text-xl font-black text-navy text-right">
                      {formatCurrency(booking.totalAmount)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleViewInvoice(booking._id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-bold text-darkText transition-smooth"
                    >
                      <FileText className="w-3.5 h-3.5 text-primary" />
                      <span>Invoice</span>
                    </button>

                    <Link to={`/customer/bookings/${booking._id}`}>
                      <Button variant="secondary" size="sm">
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        <span>Tracking</span>
                      </Button>
                    </Link>

                    {['pending', 'confirmed'].includes(booking.status) && (
                      <button
                        onClick={() => handleCancelBooking(booking._id)}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-danger hover:bg-rose-50 transition-smooth"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-20 bg-white rounded-3xl border border-slate-200 p-8 space-y-4">
          <Calendar className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-lg font-bold text-darkText">No Bookings Found</h3>
          <p className="text-xs text-secondaryText max-w-sm mx-auto">
            You don't have any bookings matching this status. Explore our catalog to book your first service!
          </p>
          <Link to="/services">
            <Button variant="accent">Explore Services</Button>
          </Link>
        </div>
      )}

      {/* Invoice Viewer Modal */}
      <Modal
        isOpen={isInvoiceModalOpen}
        onClose={() => setIsInvoiceModalOpen(false)}
        title="Official Balumuni & Associates Invoice"
        maxWidth="max-w-4xl"
      >
        {invoiceLoading ? (
          <div className="py-12 flex justify-center">
            <Spinner />
          </div>
        ) : invoiceData ? (
          <BalumuniInvoice
            invoice={invoiceData}
            mode="invoice"
            isCustomerView={true}
            onClose={() => setIsInvoiceModalOpen(false)}
          />
        ) : (
          <div className="p-8 text-center text-xs text-secondaryText">No invoice found for this order.</div>
        )}
      </Modal>
    </div>
  );
};
