import React, { useState, useRef, useEffect } from 'react';
import { Package, ChevronDown, ImageIcon, X, ExternalLink } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';

export const ProductsTableDropdown = ({
  quotation,
  items: rawItems,
  partNumber: rawPartNumber,
  customerImages = [],
  onViewImage,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Extract normalized list of items
  const parseItems = () => {
    const qItems = rawItems || quotation?.items;
    if (Array.isArray(qItems) && qItems.length > 0) {
      return qItems.map((it, idx) => ({
        id: idx + 1,
        partNumber: it.partNumber || it.itemName || `Item #${idx + 1}`,
        name: it.name || it.itemName || it.partNumber || 'Standard Industrial Part',
        quantity: Number(it.quantity) || 1,
        rate: Number(it.rate || it.unitPrice || 0),
        amount: Number(it.amount || it.totalAmount || 0),
        category: it.category || '',
      }));
    }

    const pNum = rawPartNumber || quotation?.partNumber || quotation?.subject || '';
    if (pNum.includes(',')) {
      return pNum
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean)
        .map((part, idx) => ({
          id: idx + 1,
          partNumber: part,
          name: part,
          quantity: 1,
          rate: 0,
          amount: 0,
          category: '',
        }));
    }

    if (pNum) {
      return [
        {
          id: 1,
          partNumber: pNum,
          name: quotation?.subject || pNum,
          quantity: Number(quotation?.quantity) || 1,
          rate: Number(quotation?.approvedPrice || quotation?.targetPrice || 0),
          amount: Number(quotation?.totalAmount || 0),
          category: quotation?.brand || '',
        },
      ];
    }

    return [
      {
        id: 1,
        partNumber: 'Industrial Part',
        name: 'Standard Industrial Line Item',
        quantity: 1,
        rate: 0,
        amount: 0,
        category: '',
      },
    ];
  };

  const items = parseItems();
  const firstItem = items[0]?.partNumber || 'Item';
  const otherCount = items.length - 1;
  const images = customerImages?.length ? customerImages : quotation?.customerImages || [];
  const hasImages = Array.isArray(images) && images.length > 0;

  return (
    <div className="relative inline-block text-left" ref={dropdownRef} onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-1.5 flex-nowrap">
        {/* Toggle Button */}
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-all border cursor-pointer select-none max-w-[200px] ${
            isOpen
              ? 'bg-blue-100 text-blue-900 border-blue-300 ring-2 ring-primary/20 shadow-xs'
              : 'bg-slate-50 hover:bg-blue-50 text-navy border-slate-200 hover:border-blue-200 shadow-2xs'
          }`}
          title="Click to view all products in dropdown"
        >
          <Package className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="font-mono font-bold truncate text-[11px] text-slate-900">{firstItem}</span>

          {otherCount > 0 && (
            <span className="shrink-0 px-1.5 py-0.2 rounded-md bg-amber-400 text-slate-950 font-black text-[9px] shadow-2xs">
              +{otherCount}
            </span>
          )}

          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-primary' : ''
            }`}
          />
        </button>

        {/* Count badge */}
        <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 font-mono">
          {items.length} {items.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      {/* Customer Image Indicator Badge */}
      {hasImages && (
        <div className="mt-1 flex items-center gap-1 text-[10px] text-primary font-bold">
          <ImageIcon className="w-3 h-3" />
          <span>{images.length} Attached Photo(s)</span>
        </div>
      )}

      {/* Dropdown Card / Menu */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 z-40 w-72 sm:w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-2">
            <div className="flex items-center gap-1.5">
              <Package className="w-4 h-4 text-primary" />
              <span className="font-black text-xs text-navy uppercase tracking-wider">
                Quotation Products ({items.length})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* List of Products */}
          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 pr-1 space-y-1">
            {items.map((it, idx) => (
              <div key={idx} className="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-2 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-blue-50 text-primary font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="font-mono font-black text-slate-900 text-xs truncate">{it.partNumber}</span>
                  </div>
                  {it.name && it.name !== it.partNumber && (
                    <p className="text-[11px] text-slate-500 truncate pl-5">{it.name}</p>
                  )}
                  {it.category && (
                    <span className="inline-block text-[9px] uppercase font-bold text-slate-400 pl-5">
                      {it.category}
                    </span>
                  )}
                </div>

                <div className="text-right shrink-0">
                  <span className="font-mono font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded text-[10px]">
                    Qty: {it.quantity}
                  </span>
                  {it.amount > 0 && (
                    <p className="font-mono font-black text-emerald-700 text-[11px] mt-0.5">
                      {formatCurrency(it.amount)}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Attached Customer Photos Preview */}
          {hasImages && (
            <div className="mt-2.5 pt-2 border-t border-slate-100">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                Attached Photos ({images.length})
              </span>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {images.slice(0, 4).map((img, i) => (
                  <a
                    key={i}
                    href={typeof img === 'string' ? img : img.url}
                    target="_blank"
                    rel="noreferrer"
                    className="w-12 h-12 rounded-lg border border-slate-200 overflow-hidden shrink-0 group relative"
                  >
                    <img
                      src={typeof img === 'string' ? img : img.url}
                      alt="Product upload"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <ExternalLink className="w-3.5 h-3.5 text-white" />
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
