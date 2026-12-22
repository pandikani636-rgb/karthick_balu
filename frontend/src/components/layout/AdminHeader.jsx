import React from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, Bell, Shield, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BackButton } from '../common/BackButton';

const ROUTE_TITLES = [
  { path: '/admin/manual-quotation', title: 'Manual Quotation' },
  { path: '/admin/purchase-management', title: 'Purchase Management' },
  { path: '/admin/purchases', title: 'Invoice Purchase' },
  { path: '/admin/motors', title: 'Motor' },
  { path: '/admin/enquiries', title: 'Enquiry' },
  { path: '/admin/quotations', title: 'Quotation' },
  { path: '/admin/invoices', title: 'Invoice' },
  { path: '/admin/customers', title: 'Customer Directory & Pricing' },
  { path: '/admin/coupons', title: 'Coupons & Deals' },
  { path: '/admin/advertisements', title: 'Popups' },
  { path: '/admin/scrap-prices', title: 'Scrap Materials' },
  { path: '/admin/ticket-bookings', title: 'Ticket Bookings' },
  { path: '/admin/labour-insurance', title: 'Labour Insurance' },
  { path: '/admin/santhi-gears', title: 'Shanthi Gears' },
  { path: '/admin/vignesh-gears', title: 'Vignesh Gears' },
  { path: '/admin/pdf-catalog', title: 'PDF Catalog Import' },
  { path: '/admin/bookings', title: 'Orders & Bookings' },
  { path: '/admin/services', title: 'Products & Bearings' },
  { path: '/admin/categories', title: 'Categories' },
  { path: '/admin/packages', title: 'Packages & Tiers' },
  { path: '/admin/payments', title: 'Payments' },
  { path: '/admin/user-uploads', title: 'Customer Uploads' },
  { path: '/admin/reports', title: 'Reports & Exports' },
  { path: '/admin/banners', title: 'Hero Banners' },
  { path: '/admin/content', title: 'FAQs & Content' },
  { path: '/admin/settings', title: 'Platform Settings' },
  { path: '/admin', title: 'Dashboard Overview' },
];

export const AdminHeader = ({ title, subtitle, onToggleSidebar }) => {
  const { user } = useAuth();
  const location = useLocation();
  const resolvedTitle =
    title ||
    ROUTE_TITLES.find((entry) =>
      entry.path === '/admin'
        ? location.pathname === '/admin' || location.pathname === '/admin/'
        : location.pathname.startsWith(entry.path)
    )?.title ||
    'Dashboard Overview';

  return (
    <header className="h-20 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-20">
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-smooth"
        >
          <Menu className="w-5 h-5" />
        </button>
        <BackButton inline label="Back" fallbackPath="/admin" />
        <div>
          <h1 className="text-xl font-bold text-navy">{resolvedTitle}</h1>
          {subtitle && <p className="text-xs text-secondaryText">{subtitle}</p>}
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-lightBlue border border-blue-200 text-xs font-semibold text-primary">
          <Shield className="w-3.5 h-3.5" />
          <span>Admin Authorization Active</span>
        </div>

        <div className="flex items-center gap-3 pl-4 border-l border-slate-200">
          <div className="w-9 h-9 rounded-full bg-blue-100 text-primary border border-blue-200 flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
            <User className="w-4 h-4" />
          </div>
          <div className="hidden md:block text-left">
            <p className="text-xs font-bold text-darkText leading-tight">{user?.name}</p>
            <p className="text-[10px] uppercase font-bold text-accent-hover tracking-wider">
              {user?.role}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
};
