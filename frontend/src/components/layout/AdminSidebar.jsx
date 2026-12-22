import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  Layers,
  Package,
  CalendarCheck,
  Users,
  Image as ImageIcon,
  TicketPercent,
  MessageSquare,
  HelpCircle,
  Settings,
  ExternalLink,
  LogOut,
  FileSpreadsheet,
  FileUp,
  FileCheck,
  Languages,
  ChevronRight,
  ShoppingBag,
  Ticket,
  TrendingUp,
  Sparkles,
  HardHat,
  Lock,
  Receipt,
  Percent,
  ClipboardList,
  Cog,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export const AdminSidebar = ({ isCollapsed, isMobileOpen, onCloseMobile, onToggle }) => {
  const { logout } = useAuth();
  const { isTamil, toggleLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const currentTab = new URLSearchParams(location.search).get('tab');
  const currentCustomerType = new URLSearchParams(location.search).get('customerType');

  const [hoveredMenuId, setHoveredMenuId] = useState(null);
  const [flyoutTop, setFlyoutTop] = useState(0);
  const [hoveredTooltip, setHoveredTooltip] = useState(null); // { label, top }
  const closeTimerRef = useRef(null);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const showIconTooltip = (label, e) => {
    if (!e?.currentTarget) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setHoveredTooltip({
      label,
      top: rect.top + rect.height / 2,
    });
  };

  const hideIconTooltip = () => {
    setHoveredTooltip(null);
  };

  const openFlyout = (menuId, e) => {
    clearCloseTimer();
    if (e?.currentTarget) {
      const rect = e.currentTarget.getBoundingClientRect();
      setFlyoutTop(Math.min(rect.top, Math.max(80, window.innerHeight - 180)));
    }
    setHoveredMenuId(menuId);
  };

  const scheduleCloseFlyout = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setHoveredMenuId(null);
    }, 180);
  };

  const primaryMenuItems = [
    {
      id: 'dashboard',
      label: 'Dashboard View',
      to: '/admin',
      icon: LayoutDashboard,
      end: true,
    },
    {
      id: 'enquiry',
      label: 'Enquiry',
      to: '/admin/enquiries',
      icon: MessageSquare,
    },
    {
      id: 'enquiry_management',
      label: 'Quotation',
      to: '/admin/quotations',
      icon: ClipboardList,
    },
    {
      id: 'invoice',
      label: 'Invoice',
      to: '/admin/invoices',
      icon: Receipt,
    },
    {
      id: 'discount',
      label: 'Discount',
      to: '/admin/customers',
      icon: Percent,
      children: [
        { label: 'Customer Directory of Pricing', to: '/admin/customers' },
        { label: 'Coupons & Deals', to: '/admin/coupons' },
      ],
    },
    {
      id: 'gears',
      label: 'Shanthi Gears and Vignesh Gears',
      to: '/admin/santhi-gears',
      icon: Briefcase,
      children: [
        { label: 'Shanthi Gears Page', to: '/admin/santhi-gears' },
        { label: 'Vignesh Gears Page', to: '/admin/vignesh-gears' },
      ],
    },
    {
      id: 'popups',
      label: 'Popups',
      to: '/admin/advertisements',
      icon: Sparkles,
    },
    {
      id: 'scrap',
      label: 'Scrap Materials',
      to: '/admin/scrap-prices',
      icon: TrendingUp,
    },
    {
      id: 'tickets',
      label: 'Ticket Bookings',
      to: '/admin/ticket-bookings',
      icon: Ticket,
    },
    {
      id: 'insurance',
      label: 'Labour Insurance',
      to: '/admin/labour-insurance',
      icon: HardHat,
    },
  ];

  const secondaryGroups = [
    {
      groupTitle: 'Purchases, Orders & Catalogs',
      items: [
        { label: 'Manual Quotation', to: '/admin/manual-quotation', icon: FileSpreadsheet },
        { label: 'Motor', to: '/admin/motors', icon: Cog },
        { label: 'Purchase Management', to: '/admin/purchase-management', icon: Package },
        { label: 'Invoice Purchase', to: '/admin/purchases', icon: ShoppingBag },
        { label: t('admin_orders') || 'Orders & Bookings', to: '/admin/bookings', icon: CalendarCheck },
        { label: t('admin_pdf_catalog') || 'PDF Catalog Import', to: '/admin/pdf-catalog', icon: FileUp },
        { label: 'Admin Private Files (Internal)', to: '/admin/pdf-catalog?tab=admin_only', icon: Lock },
        { label: 'Products & Bearings', to: '/admin/services', icon: Briefcase },
        { label: 'Categories', to: '/admin/categories', icon: Layers },
        { label: 'Packages & Tiers', to: '/admin/packages', icon: Package },
      ],
    },
    {
      groupTitle: 'System & Settings',
      items: [
        { label: t('admin_reports') || 'Reports & Exports', to: '/admin/reports', icon: FileSpreadsheet },
        { label: 'Hero Banners', to: '/admin/banners', icon: ImageIcon },
        { label: 'FAQs & Content', to: '/admin/content', icon: HelpCircle },
        { label: 'Platform Settings', to: '/admin/settings', icon: Settings },
      ],
    },
  ];

  const activeFlyoutItem = primaryMenuItems.find((item) => item.id === hoveredMenuId && item.children?.length);

  const isPrimaryItemActive = (item) => {
    if (item.id === 'dashboard') return location.pathname === '/admin';
    if (item.id === 'enquiry') return location.pathname === '/admin/enquiries';
    if (item.id === 'enquiry_management') return location.pathname === '/admin/quotations';
    if (item.id === 'discount') return location.pathname === '/admin/customers' || location.pathname === '/admin/coupons';
    if (item.id === 'gears') return location.pathname === '/admin/santhi-gears' || location.pathname === '/admin/vignesh-gears';
    return location.pathname === item.to;
  };

  return (
    <aside
      className={`bg-slate-950 text-slate-200 border-r border-slate-800 flex flex-col h-full transition-all duration-300 z-40 select-none ${
        isMobileOpen
          ? 'fixed inset-y-0 left-0 w-64 shadow-2xl translate-x-0'
          : 'fixed inset-y-0 left-0 w-64 -translate-x-full md:relative md:translate-x-0'
      } ${
        isCollapsed ? 'md:w-20' : 'md:w-64'
      }`}
    >
      {/* Brand & Workspace Area */}
      <div className="h-20 flex items-center px-4 border-b border-slate-800/80 shrink-0">
        {!isCollapsed ? (
          <Link to="/admin" className="flex items-center gap-3 group min-w-0">
            <div className="w-12 h-12 rounded-xl bg-white p-1 flex items-center justify-center shadow-md shrink-0">
              <img src="/bm-logo.png" alt="BM Logo" className="w-full h-full object-contain" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="font-sans font-black text-[13px] tracking-wide leading-tight block text-amber-400 uppercase">
                BALUMUNI AND ASSOCIATES
              </span>
              <span className="text-[10px] uppercase font-bold tracking-wider text-blue-400 block mt-1">
                Admin Console
              </span>
            </div>
          </Link>
        ) : (
          <Link to="/admin" className="mx-auto" title="Balumuni and Associates Admin">
            <div className="w-12 h-12 rounded-xl bg-white p-1 flex items-center justify-center shadow-md">
              <img src="/bm-logo.png" alt="BM Logo" className="w-full h-full object-contain" />
            </div>
          </Link>
        )}
      </div>

      {/* Navigation Groups List */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-5">
        {/* Primary Ordered Menu */}
        <div className="space-y-0.5">
          {!isCollapsed && (
            <p className="px-3 pb-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
              Main Menu
            </p>
          )}
          {primaryMenuItems.map((item) => {
            const Icon = item.icon;
            const active = isPrimaryItemActive(item);
            const hasChildren = Boolean(item.children?.length);

            return (
              <div
                key={item.id}
                onMouseEnter={(e) => {
                  if (hasChildren) {
                    hideIconTooltip();
                    openFlyout(item.id, e);
                  } else {
                    setHoveredMenuId(null);
                    if (isCollapsed) showIconTooltip(item.label, e);
                  }
                }}
                onMouseLeave={() => {
                  if (hasChildren) scheduleCloseFlyout();
                  hideIconTooltip();
                }}
                className="relative"
              >
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={() => {
                    setHoveredMenuId(null);
                    hideIconTooltip();
                    if (onCloseMobile) onCloseMobile();
                  }}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-200 group ${
                    active
                      ? 'bg-blue-600/90 text-white shadow-md shadow-blue-600/20 font-bold border-l-4 border-accent'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                  } ${isCollapsed ? 'justify-center px-0 h-10' : ''}`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0 text-accent group-hover:scale-110 transition-transform" />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!isCollapsed && hasChildren && (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-300 shrink-0" />
                  )}
                </NavLink>

                {/* Mobile inline submenu fallback only when drawer is open on mobile */}
                {isMobileOpen && hasChildren && (
                  <div className="md:hidden pl-9 pr-2 py-1 space-y-0.5">
                    {item.children.map((child) => (
                      <Link
                        key={child.to}
                        to={child.to}
                        onClick={() => {
                          if (onCloseMobile) onCloseMobile();
                        }}
                        className="block px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-300 hover:text-white hover:bg-slate-800/70"
                      >
                        • {child.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Secondary Tools Groups */}
        {secondaryGroups.map((group, groupIdx) => (
          <div key={groupIdx} className="space-y-1">
            {!isCollapsed && (
              <p className="px-3 pb-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                {group.groupTitle}
              </p>
            )}
            {isCollapsed && <div className="w-8 h-px bg-slate-800 mx-auto my-2" />}

            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const [itemPath, itemQuery] = item.to.split('?');
                const itemTab = itemQuery ? new URLSearchParams(itemQuery).get('tab') : null;

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onMouseEnter={(e) => {
                      if (isCollapsed) showIconTooltip(item.label, e);
                    }}
                    onMouseLeave={hideIconTooltip}
                    onClick={() => {
                      hideIconTooltip();
                      if (onCloseMobile) onCloseMobile();
                    }}
                    className={({ isActive }) => {
                      let active = isActive;
                      if (itemPath === '/admin/pdf-catalog') {
                        if (location.pathname === '/admin/pdf-catalog') {
                          active = itemTab ? currentTab === itemTab : currentTab !== 'admin_only';
                        } else {
                          active = false;
                        }
                      }
                      return `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-200 group relative ${
                        active
                          ? 'bg-blue-600/90 text-white shadow-md shadow-blue-600/20 font-bold border-l-4 border-accent'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                      } ${isCollapsed ? 'justify-center px-0 h-10' : ''}`;
                    }}
                  >
                    <Icon className="w-4 h-4 shrink-0 text-accent group-hover:scale-110 transition-transform" />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Horizontal Side Flyout Popup Submenu (Portaled to document.body, no extra heading) */}
      {activeFlyoutItem && typeof document !== 'undefined' &&
        createPortal(
          <div
            onMouseEnter={clearCloseTimer}
            onMouseLeave={scheduleCloseFlyout}
            style={{ top: `${flyoutTop}px` }}
            className={`hidden md:block fixed z-[9990] pl-2 ${
              isCollapsed ? 'left-20' : 'left-64'
            }`}
          >
            <div className="w-60 rounded-2xl bg-slate-900 border border-slate-700/90 shadow-2xl p-2 space-y-1 animate-fadeIn">
              {activeFlyoutItem.children.map((child) => {
                const isChildActive = location.pathname === child.to;
                return (
                  <Link
                    key={child.to}
                    to={child.to}
                    onClick={() => {
                      setHoveredMenuId(null);
                      hideIconTooltip();
                      if (onCloseMobile) onCloseMobile();
                    }}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      isChildActive
                        ? 'bg-blue-600 text-white font-bold'
                        : 'text-slate-200 hover:bg-slate-800 hover:text-amber-300'
                    }`}
                  >
                    <span>{child.label}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </Link>
                );
              })}
            </div>
          </div>,
          document.body
        )}

      {/* Smooth Animated Hover Label Outside Sidebar (Portaled to document.body so never clipped) */}
      {isCollapsed && hoveredTooltip && !activeFlyoutItem && typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{ top: `${hoveredTooltip.top}px`, left: '88px' }}
            className="hidden md:flex items-center fixed z-[9999] pointer-events-none animate-sidebarTooltip"
          >
            <div className="w-2.5 h-2.5 bg-slate-900 border-l border-b border-amber-400/60 rotate-45 -mr-1.5 z-10" />
            <div className="px-3.5 py-2 rounded-xl bg-slate-900 text-amber-300 font-bold text-xs shadow-2xl border border-amber-400/60 whitespace-nowrap tracking-wide">
              {hoveredTooltip.label}
            </div>
          </div>,
          document.body
        )}

      {/* Footer Area: Public Link, Language Toggle, and Log Out - Fixed & Prominent */}
      <div className="p-3 border-t border-slate-800 bg-slate-950 shadow-xl space-y-2 shrink-0 sticky bottom-0 z-20">
        <button
          onClick={toggleLanguage}
          onMouseEnter={(e) => {
            if (isCollapsed) showIconTooltip(isTamil ? 'தமிழ் இடைமுகம்' : 'Tamil View', e);
          }}
          onMouseLeave={hideIconTooltip}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-accent bg-slate-900 border border-slate-800 hover:bg-slate-850 hover:border-slate-700 transition-smooth ${
            isCollapsed ? 'justify-center px-0' : ''
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Languages className="w-4 h-4 text-accent shrink-0" />
            {!isCollapsed && <span>{isTamil ? 'தமிழ் இடைமுகம்' : 'Tamil View'}</span>}
          </div>
          {!isCollapsed && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/20 text-accent uppercase font-black">
              {isTamil ? 'தமிழ்' : 'EN'}
            </span>
          )}
        </button>

        <Link
          to="/"
          target="_blank"
          onMouseEnter={(e) => {
            if (isCollapsed) showIconTooltip('View Storefront', e);
          }}
          onMouseLeave={hideIconTooltip}
          className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-850 border border-slate-800/80 transition-smooth ${
            isCollapsed ? 'justify-center px-0' : ''
          }`}
        >
          <ExternalLink className="w-4 h-4 text-accent shrink-0" />
          {!isCollapsed && <span>View Storefront</span>}
        </Link>

        {/* High-Visibility Logout Button */}
        <button
          onClick={handleLogout}
          onMouseEnter={(e) => {
            if (isCollapsed) showIconTooltip('Log Out', e);
          }}
          onMouseLeave={hideIconTooltip}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-black text-rose-200 bg-rose-950/80 hover:bg-rose-600 hover:text-white border border-rose-800/80 shadow-md transition-all duration-150 cursor-pointer ${
            isCollapsed ? 'justify-center px-0' : ''
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0 text-rose-400 group-hover:text-white" />
          {!isCollapsed && <span>Log Out</span>}
        </button>
      </div>
    </aside>
  );
};
