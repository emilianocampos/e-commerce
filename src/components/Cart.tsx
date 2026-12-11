'use client';

import { useState, useEffect } from 'react';
import { useCartStore } from '@/store/cartStore';
import Image from 'next/image';
import Link from 'next/link';
import { Minus, Plus, Trash2, Tag, ArrowRight, Crown, Check, X, Sparkles, HelpCircle, ShieldCheck, CreditCard } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { FLAT_SHIPPING_RATE_ARS, isTrelewLocation, ShippingLocation } from '@/lib/shipping';
import { createClient } from '@/lib/supabase-client';
import { CheckoutButton } from './CheckoutButton';
import { validateVipCard } from '@/actions/vip';
import { validateDiscountCode } from '@/actions/settings';
import { showToast } from 'nextjs-toast-notify';
import styles from './Cart.module.css';

export function Cart() {
  const { items, removeItem, increaseQuantity, decreaseQuantity } = useCartStore();

  // VIP Card State
  const [vipInput, setVipInput] = useState('');
  const [isValidatingVip, setIsValidatingVip] = useState(false);
  const [appliedVipCard, setAppliedVipCard] = useState<{
    id: string;
    cardNumber: string;
    clientName: string;
    discountPercentage: number;
  } | null>(null);

  // Coupon Code State (e.g. POWERFEMME, DECATLON, etc.)
  const [couponInput, setCouponInput] = useState('');
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    percentage: number;
  } | null>(null);

  // Transfer Promo State (10% descuento por transferencia)
  const [isTransferPromo, setIsTransferPromo] = useState(true);
  const [userLocation, setUserLocation] = useState<ShippingLocation | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined' || !document.cookie.includes('-auth-token')) return;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      supabase
        .from('profiles')
        .select('localidad, ciudad, codigo_postal, postal_code')
        .eq('id', user.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data) setUserLocation(data);
        });
    });
  }, []);

  if (items.length === 0) {
    return (
      <div className={styles.container}>
        <div className={styles.breadcrumbs}>
          <Link href="/">Inicio</Link> &gt; <span>Carrito</span>
        </div>
        <h1 className={styles.title}>TU CARRITO</h1>
        <div className="text-center py-20 px-6 border border-zinc-200/20 rounded-[28px] bg-zinc-900/40 my-6 flex flex-col items-center justify-center shadow-sm">
          <div className="w-16 h-16 rounded-full bg-zinc-800/80 border border-zinc-700 flex items-center justify-center text-zinc-400 mb-4">
            <Tag className="w-8 h-8 text-zinc-400" />
          </div>
          <p className="text-2xl font-black text-white mb-2 tracking-tight">Tu carrito está vacío</p>
          <p className="text-sm text-zinc-400 mb-8 max-w-md">Descubre nuestros productos y encuentra todo lo que necesitas con las mejores promociones.</p>
          <Link 
            href="/shop" 
            className="inline-flex items-center justify-center bg-white hover:bg-zinc-200 text-zinc-950 font-black px-10 py-4 rounded-full text-sm tracking-wide transition-all shadow-xl active:scale-98"
          >
            Explorar catálogo
          </Link>
        </div>
      </div>
    );
  }

  // Handle VIP validation
  const handleApplyVip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vipInput.trim()) return;

    setIsValidatingVip(true);
    try {
      const res = await validateVipCard(vipInput);
      if (res.valid && res.card) {
        setAppliedVipCard(res.card);
        showToast.success(`¡Tarjeta VIP ${res.card.cardNumber} validada! (${res.card.clientName})`, { position: 'top-center' });
        setVipInput('');
      } else {
        showToast.error(res.error || 'Código VIP inválido o tarjeta inactiva', { position: 'top-center' });
      }
    } catch (err: any) {
      showToast.error('Error al validar tarjeta VIP', { position: 'top-center' });
    } finally {
      setIsValidatingVip(false);
    }
  };

  const handleRemoveVip = () => {
    setAppliedVipCard(null);
    showToast.info('Tarjeta VIP removida', { position: 'top-center' });
  };

  // Handle Coupon validation
  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;

    setIsValidatingCoupon(true);
    try {
      const res = await validateDiscountCode(couponInput);
      if (res.success && res.code && res.percentage) {
        setAppliedCoupon({ code: res.code, percentage: res.percentage });
        showToast.success(`¡Cupón ${res.code} aplicado! (${res.percentage}% OFF)`, { position: 'top-center' });
        setCouponInput('');
      } else {
        showToast.error(res.error || 'Cupón de descuento no válido', { position: 'top-center' });
      }
    } catch (err: any) {
      showToast.error('Error al verificar cupón', { position: 'top-center' });
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    showToast.info('Cupón removido', { position: 'top-center' });
  };

  // Calculations per item and totals
  let subtotalAmount = 0;
  let promoDiscountAmount = 0;
  let couponDiscountAmount = 0;
  let vipDiscountAmount = 0;

  const promoRate = isTransferPromo ? 0.10 : 0.0;
  const couponRate = appliedCoupon ? appliedCoupon.percentage / 100 : 0.0;

  const calculatedItems = items.map((item) => {
    const qty = item.quantity;
    const basePrice = item.product.price;
    const itemSubtotal = basePrice * qty;
    subtotalAmount += itemSubtotal;

    // 1. Promo transferencia
    const itemPromoDiscount = itemSubtotal * promoRate;
    promoDiscountAmount += itemPromoDiscount;

    // 2. Cupón de descuento
    const itemCouponDiscount = itemSubtotal * couponRate;
    couponDiscountAmount += itemCouponDiscount;

    const priceAfterBasePromos = itemSubtotal - itemPromoDiscount - itemCouponDiscount;

    // 3. Beneficio VIP
    let itemVipDiscount = 0;
    let itemVipRate = 0;
    let isVipExcluded = false;

    if (appliedVipCard) {
      const productVip = item.product.vip_discount_percentage !== null && item.product.vip_discount_percentage !== undefined
        ? Number(item.product.vip_discount_percentage)
        : appliedVipCard.discountPercentage;

      const isStackable = item.product.vip_stackable !== false;

      if (productVip === 0) {
        isVipExcluded = true;
      } else if (!isStackable && (promoRate > 0 || couponRate > 0)) {
        isVipExcluded = true; // No acumulable si ya tiene promo o cupón
      } else {
        itemVipRate = productVip / 100;
        itemVipDiscount = Math.max(0, priceAfterBasePromos) * itemVipRate;
        vipDiscountAmount += itemVipDiscount;
      }
    }

    const itemFinalTotal = Math.max(0, priceAfterBasePromos - itemVipDiscount);

    return {
      ...item,
      itemSubtotal,
      itemPromoDiscount,
      itemCouponDiscount,
      itemVipDiscount,
      itemVipRate,
      isVipExcluded,
      itemFinalTotal,
    };
  });

  const productsTotal = Math.max(0, subtotalAmount - promoDiscountAmount - couponDiscountAmount - vipDiscountAmount);
  const hasLocation = Boolean(userLocation?.localidad || userLocation?.ciudad || userLocation?.codigo_postal || userLocation?.postal_code);
  const isTrelew = isTrelewLocation(userLocation);
  const shippingCost = items.length > 0 && hasLocation && !isTrelew ? FLAT_SHIPPING_RATE_ARS : 0;
  const totalAmount = productsTotal + shippingCost;

  return (
    <div className={styles.container}>
      <div className={styles.breadcrumbs}>
        <Link href="/">Inicio</Link> &gt; <span>Carrito</span>
      </div>
      
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <h1 className={styles.title}>TU CARRITO</h1>
        {appliedVipCard && (
          <div className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-500/15 via-amber-400/10 to-transparent border border-amber-300 px-4 py-2 rounded-2xl">
            <Crown className="w-5 h-5 text-amber-600" />
            <div>
              <span className="text-xs font-black text-amber-900 uppercase tracking-wider block">
                Cliente VIP Klonfark: {appliedVipCard.clientName}
              </span>
              <span className="text-[11px] text-amber-700">Tarjeta #{appliedVipCard.cardNumber}</span>
            </div>
          </div>
        )}
      </div>
      
      <div className={styles.grid}>
        {/* Left Column: Items */}
        <div className={styles.itemsBox}>
          {calculatedItems.map((item) => (
            <div key={`${item.product.id}-${item.selectedSize}-${item.selectedColor || ''}`} className={styles.itemRow}>
              <div className={styles.itemImage}>
                {item.product.image && (
                  <Image src={item.product.image} alt={item.product.title} fill unoptimized className="object-cover" />
                )}
              </div>
              
              <div className={styles.itemInfo}>
                <div>
                  <h3 className={styles.itemTitle}>{item.product.title}</h3>
                  {item.product.type === 'SUPPLEMENT' ? (
                    item.product.supplement_information?.flavor && (
                      <p className={styles.itemDetail}>Sabor: <span>{item.product.supplement_information.flavor}</span></p>
                    )
                  ) : (
                    <>
                      {item.selectedSize && item.selectedSize !== 'Único' && item.selectedSize.trim() !== '' && (
                        <p className={styles.itemDetail}>Talle: <span>{item.selectedSize}</span></p>
                      )}
                      {item.selectedColor && <p className={styles.itemDetail}>Color: <span>{item.selectedColor}</span></p>}
                    </>
                  )}

                  {/* VIP Badges for this product */}
                  {appliedVipCard && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {item.itemVipDiscount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-md">
                          <Crown className="w-3 h-3 text-amber-600" />
                          Beneficio VIP: {Math.round(item.itemVipRate * 100)}% OFF (-{formatCurrency(item.itemVipDiscount)})
                        </span>
                      ) : item.isVipExcluded ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium bg-zinc-100 text-zinc-600 border border-zinc-200 px-2 py-0.5 rounded-md">
                          {item.product.vip_discount_percentage === 0 ? 'Sin beneficio VIP' : 'VIP no acumulable con promo'}
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>
                
                <button
                  className={styles.deleteBtn}
                  onClick={() => {
                    removeItem(item.product.id, item.selectedSize, item.selectedColor);
                    showToast.error('Producto eliminado', { position: 'top-center', duration: 3000 });
                  }}
                  aria-label="Eliminar producto"
                >
                  <Trash2 size={24} />
                </button>
                
                <div className={styles.itemBottom}>
                  <div>
                    <p className={styles.itemPrice}>{formatCurrency(item.product.price)}</p>
                    {(item.itemPromoDiscount > 0 || item.itemVipDiscount > 0) && (
                      <span className="text-xs font-bold text-emerald-600">
                        Final x unidad: {formatCurrency(item.itemFinalTotal / item.quantity)}
                      </span>
                    )}
                  </div>
                  
                  <div className={styles.quantityControl}>
                    <button
                      className={styles.quantityBtn}
                      onClick={() => decreaseQuantity(item.product.id, item.selectedSize, item.selectedColor)}
                      disabled={item.quantity <= 1}
                      aria-label="Disminuir cantidad"
                    >
                      <Minus size={16} strokeWidth={3} />
                    </button>
                    <span className={styles.quantityValue}>{item.quantity}</span>
                    <button
                      className={styles.quantityBtn}
                      onClick={() => increaseQuantity(item.product.id, item.selectedSize, item.selectedColor)}
                      disabled={item.quantity >= item.product.stock}
                      aria-label="Aumentar cantidad"
                    >
                      <Plus size={16} strokeWidth={3} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Right Column: Order Summary */}
        <div className={styles.summaryBox}>
          <h2 className={styles.summaryTitle}>Resumen de la compra</h2>

          {/* TRANSFER PROMO TOGGLE */}
          <div className={`mb-5 p-4 rounded-2xl transition-all border ${
            isTransferPromo 
              ? 'bg-emerald-500/10 border-emerald-500/40 shadow-sm shadow-emerald-500/10' 
              : 'bg-white/5 border-white/10 hover:border-white/20'
          }`}>
            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isTransferPromo}
                onChange={(e) => setIsTransferPromo(e.target.checked)}
                className="mt-0.5 w-4 h-4 text-emerald-500 rounded border-zinc-600 bg-zinc-900/80 focus:ring-emerald-500/50 cursor-pointer accent-emerald-500 shrink-0"
              />
              <div className="text-xs">
                <span className="font-extrabold text-white block tracking-wide">
                  💸 Promo Transferencia / Efectivo (-10% OFF)
                </span>
                <span className="text-zinc-300 block mt-1 leading-relaxed">
                  Aplica automáticamente un 10% de descuento directo sobre tus productos.
                </span>
              </div>
            </label>
          </div>

          {/* VIP CARD INPUT / ACTIVE CARD */}
          <div className="mb-5">
            {!appliedVipCard ? (
              <form onSubmit={handleApplyVip} className="space-y-2">
                <label className="block text-xs font-bold text-zinc-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5 text-amber-400" />
                  ¿Tenés Tarjeta VIP Klonfark?
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      placeholder="Ingresar número de tarjeta (ej. VIP-1001)"
                      value={vipInput}
                      onChange={(e) => setVipInput(e.target.value.toUpperCase())}
                      className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-300 rounded-xl text-xs font-mono font-bold text-zinc-900 placeholder:font-sans placeholder:font-normal placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isValidatingVip || !vipInput.trim()}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-xs shadow-sm shadow-orange-500/20 disabled:opacity-50 transition-all whitespace-nowrap cursor-pointer"
                  >
                    {isValidatingVip ? 'Validando...' : 'Aplicar'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/40 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white flex items-center justify-center shrink-0">
                    <Crown className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white block">
                      Tarjeta VIP #{appliedVipCard.cardNumber}
                    </span>
                    <span className="text-[11px] text-amber-300 block">
                      Beneficio activo para {appliedVipCard.clientName}
                    </span>
                  </div>
                </div>
                <button
                  onClick={handleRemoveVip}
                  className="p-1.5 rounded-lg text-amber-300 hover:bg-amber-500/20 hover:text-white transition-colors"
                  title="Quitar tarjeta VIP"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
          
          {/* COUPON CODE INPUT / ACTIVE COUPON */}
          <div className="mb-5">
            {!appliedCoupon ? (
              <form onSubmit={handleApplyCoupon} className="space-y-2">
                <label className="block text-xs font-bold text-zinc-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-orange-500" />
                  ¿Tenés un cupón de descuento?
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      placeholder="Ej: POWERFEMME"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-300 rounded-xl text-xs font-mono font-bold text-zinc-900 placeholder:font-sans placeholder:font-normal placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isValidatingCoupon || !couponInput.trim()}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-xs shadow-sm shadow-orange-500/20 disabled:opacity-50 transition-all whitespace-nowrap cursor-pointer"
                  >
                    {isValidatingCoupon ? 'Validando...' : 'Aplicar'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-3.5 rounded-2xl bg-orange-500/10 border border-orange-500/40 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white flex items-center justify-center shrink-0">
                    <Tag className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white block">
                      Cupón {appliedCoupon.code} (-{appliedCoupon.percentage}%)
                    </span>
                    <span className="text-[11px] text-zinc-300 block">
                      Descuento aplicado en el resumen
                    </span>
                  </div>
                </div>
                <button
                  onClick={handleRemoveCoupon}
                  className="p-1.5 rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white transition-colors"
                  title="Quitar cupón"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
          
          {/* DETAILED SUMMARY BREAKDOWN */}
          <div className="space-y-3 pt-2 text-sm border-t border-zinc-100">
            <div className={styles.summaryRow}>
              <span className={styles.summaryLabel}>Precio</span>
              <span className={styles.summaryValue}>{formatCurrency(subtotalAmount)}</span>
            </div>

            {promoDiscountAmount > 0 && (
              <div className="flex justify-between items-center text-emerald-600 font-medium">
                <span>Promo transferencia (-10%)</span>
                <span>-{formatCurrency(promoDiscountAmount)}</span>
              </div>
            )}

            {couponDiscountAmount > 0 && (
              <div className="flex justify-between items-center text-blue-600 font-medium">
                <span>Cupón de descuento ({appliedCoupon?.code} -{appliedCoupon?.percentage}%)</span>
                <span>-{formatCurrency(couponDiscountAmount)}</span>
              </div>
            )}

            {vipDiscountAmount > 0 && (
              <div className="flex justify-between items-center text-amber-700 font-bold">
                <span className="flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5 text-amber-500" />
                  Beneficio VIP
                </span>
                <span>-{formatCurrency(vipDiscountAmount)}</span>
              </div>
            )}

            {shippingCost > 0 && (
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>Envío</span>
                <span className={styles.summaryValue}>{formatCurrency(shippingCost)}</span>
              </div>
            )}
          </div>
          
          <hr className={styles.summaryDivider} />
          
          <div className={styles.totalRow}>
            <span className={styles.totalLabel}>Total</span>
            <span className={styles.totalValue}>{formatCurrency(totalAmount)}</span>
          </div>

          <CheckoutButton 
            vipCardCode={appliedVipCard?.cardNumber}
            isTransferPromo={isTransferPromo}
            promoCode={appliedCoupon?.code}
          />
        </div>
      </div>
    </div>
  );
}
