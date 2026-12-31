import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useCart } from '../context/CartContext';
import FreshnessBadge from '../components/FreshnessBadge';
import { formatHarvestAge } from '../utils/formatters';
import { getApiUrl } from '../config/api';
import {
  Bookmark,
  ShoppingCart,
  Trash2,
  ShieldCheck,
  MapPin,
  Calendar,
  ArrowRight,
  CheckCircle2,
  TrendingDown
} from 'lucide-react';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80';

const getProductId = (item) =>
  item?.product_id ?? item?.product?.id ?? item?.id ?? null;

const toFiniteNumber = (value) => {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const getResponseError = async (response, fallback) => {
  try {
    const data = await response.json();
    return data.message || data.error || fallback;
  } catch {
    return fallback;
  }
};

export default function Wishlist() {
  const { t, lang } = useLanguage();
  const { addToCart } = useCart();
  const isBangla = lang === 'bn';

  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [removingIds, setRemovingIds] = useState({});
  const [removeErrors, setRemoveErrors] = useState({});
  const [cartStatus, setCartStatus] = useState({});
  const [cartErrors, setCartErrors] = useState({});

  const fetchWishlist = useCallback(async (signal) => {
    try {
      setLoading(true);
      setError('');

      const token = localStorage.getItem('agromarket_token');

      if (!token) {
        throw new Error(
          isBangla
            ? 'Wishlist দেখতে লগইন করুন।'
            : 'Please log in to view your wishlist.'
        );
      }

      const response = await fetch(getApiUrl('/api/wishlists'), {
        headers: {
          Authorization: `Bearer ${token}`
        },
        signal
      });

      if (!response.ok) {
        throw new Error(
          await getResponseError(
            response,
            isBangla
              ? 'Wishlist লোড করা যায়নি।'
              : 'Failed to load wishlist.'
          )
        );
      }

      const data = await response.json();

      if (!Array.isArray(data.wishlist)) {
        throw new Error(
          isBangla
            ? 'সার্ভার থেকে সঠিক Wishlist data পাওয়া যায়নি।'
            : 'Invalid wishlist data received from server.'
        );
      }

      setWishlist(data.wishlist);
    } catch (err) {
      if (err.name === 'AbortError') return;

      setError(
        err.message ||
          (isBangla
            ? 'Wishlist লোড করতে সমস্যা হয়েছে।'
            : 'Something went wrong while loading wishlist.')
      );
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [isBangla]);

  useEffect(() => {
    const controller = new AbortController();

    fetchWishlist(controller.signal);

    return () => controller.abort();
  }, [fetchWishlist]);

  const handleRemove = async (productId) => {
    if (!productId || removingIds[productId]) return;

    setRemovingIds((prev) => ({
      ...prev,
      [productId]: true
    }));

    setRemoveErrors((prev) => ({
      ...prev,
      [productId]: ''
    }));

    try {
      const token = localStorage.getItem('agromarket_token');

      if (!token) {
        throw new Error(
          isBangla ? 'আবার লগইন করুন।' : 'Please log in again.'
        );
      }

      const response = await fetch(
        getApiUrl(`/api/wishlists/${encodeURIComponent(productId)}`),
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (!response.ok) {
        throw new Error(
          await getResponseError(
            response,
            isBangla
              ? 'পণ্যটি Wishlist থেকে সরানো যায়নি।'
              : 'Could not remove this product from wishlist.'
          )
        );
      }

      setWishlist((prev) =>
        prev.filter((item) => String(getProductId(item)) !== String(productId))
      );
    } catch (err) {
      setRemoveErrors((prev) => ({
        ...prev,
        [productId]:
          err.message ||
          (isBangla ? 'পণ্য সরানো যায়নি।' : 'Failed to remove product.')
      }));
    } finally {
      setRemovingIds((prev) => ({
        ...prev,
        [productId]: false
      }));
    }
  };

  const handleAddToCart = (product) => {
    const productId = getProductId(product);

    if (!productId || cartStatus[productId] === 'adding') return;

    const normalizedProduct = {
      ...(product.product || {}),
      ...product,
      id: productId
    };

    setCartErrors((prev) => ({
      ...prev,
      [productId]: ''
    }));

    setCartStatus((prev) => ({
      ...prev,
      [productId]: 'adding'
    }));

    try {
      const added = addToCart(
        normalizedProduct,
        1,
        normalizedProduct.unit || 'kg'
      );

      if (!added) {
        throw new Error(
          isBangla
            ? 'কার্টে যোগ করা যায়নি। স্টক পরীক্ষা করুন।'
            : 'Could not add this item. Please check its stock.'
        );
      }

      setCartStatus((prev) => ({
        ...prev,
        [productId]: 'added'
      }));
    } catch (err) {
      setCartStatus((prev) => ({
        ...prev,
        [productId]: 'error'
      }));

      setCartErrors((prev) => ({
        ...prev,
        [productId]:
          err.message ||
          (isBangla
            ? 'কার্টে যোগ করতে সমস্যা হয়েছে।'
            : 'Something went wrong while adding to cart.')
      }));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Page Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200 shadow-xs">
            <Bookmark className="w-5 h-5" />
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
            {t('wishlistTitle')}
          </h1>
        </div>

        <p className="text-slate-500 text-sm">
          {t('wishlistSubtitle')}
        </p>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="py-20 text-center" role="status">
          <div className="w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-600 font-semibold">
            {t('processing')}
          </p>
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="bg-white rounded-3xl p-8 sm:p-12 text-center border border-rose-100 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <Bookmark className="w-7 h-7" />
          </div>

          <h2 className="text-xl font-black text-slate-900 mb-2">
            {isBangla ? 'Wishlist লোড করা যায়নি' : 'Unable to load wishlist'}
          </h2>

          <p className="text-sm text-rose-600 mb-6" role="alert">
            {error}
          </p>

          <button
            type="button"
            onClick={() => fetchWishlist()}
            className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-colors"
          >
            {isBangla ? 'আবার চেষ্টা করুন' : 'Try Again'}
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && wishlist.length === 0 && (
        <div className="bg-white rounded-3xl p-12 sm:p-16 text-center border border-emerald-100 shadow-sm space-y-5">
          <div className="w-20 h-20 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100 shadow-xs">
            <Bookmark className="w-9 h-9" />
          </div>

          <h2 className="text-2xl font-black text-slate-900">
            {t('wishlistEmpty')}
          </h2>

          <p className="text-slate-500 text-sm max-w-md mx-auto">
            {isBangla
              ? 'পছন্দের তাজা ফসল সেভ করে রাখুন এবং রিয়েল-টাইম মূল্য হ্রাসের চমৎকার সুযোগ গ্রহণ করুন।'
              : 'Save fresh seasonal crops to monitor real-time age discounts and buy at peak prices.'}
          </p>

          <Link
            to="/products"
            className="inline-flex items-center gap-2 px-8 py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl shadow-lg shadow-emerald-600/30 transition-all text-sm"
          >
            <span>{t('startShoppingBtn')}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* Wishlist Produce Grid */}
      {!loading && !error && wishlist.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {wishlist.map((item) => {
            const productId = getProductId(item);

            const currentPrice =
              toFiniteNumber(item.current_dynamic_price_bdt) ??
              toFiniteNumber(item.base_price_bdt);

            const basePrice = toFiniteNumber(item.base_price_bdt);

            const hasDiscount =
              currentPrice !== null &&
              basePrice !== null &&
              currentPrice < basePrice;

            const savings = hasDiscount
              ? basePrice - currentPrice
              : 0;

            const ageValue = toFiniteNumber(item.age_in_days);
            const validAge = ageValue !== null && ageValue >= 0;

            const harvestAgeFormatted = validAge
              ? formatHarvestAge(ageValue, lang)
              : null;

            const displayTitle =
              isBangla && item.title_bn
                ? item.title_bn
                : item.title || (isBangla ? 'নামহীন পণ্য' : 'Unnamed product');

            const isRemoving = Boolean(removingIds[productId]);
            const isAdding = cartStatus[productId] === 'adding';
            const isAdded = cartStatus[productId] === 'added';

            return (
              <div
                key={item.wishlist_id || productId}
                className="bg-white rounded-3xl overflow-hidden border border-emerald-100 shadow-xs hover:shadow-lg transition-all duration-300 flex flex-col justify-between"
              >
                {/* Image Section */}
                <div className="relative h-48 bg-slate-100 overflow-hidden">
                  <img
                    src={item.image_url || FALLBACK_IMAGE}
                    alt={displayTitle}
                    loading="lazy"
                    onError={(event) => {
                      event.currentTarget.onerror = null;
                      event.currentTarget.src = FALLBACK_IMAGE;
                    }}
                    className="w-full h-full object-cover"
                  />

                  {/* Remove Button */}
                  <button
                    type="button"
                    onClick={() => handleRemove(productId)}
                    disabled={!productId || isRemoving}
                    aria-label={isBangla ? 'Wishlist থেকে সরান' : 'Remove from wishlist'}
                    className="absolute top-3 right-3 p-2 bg-white/90 hover:bg-white text-rose-500 hover:text-rose-700 rounded-full shadow-md backdrop-blur-md transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    title={t('removeItem')}
                  >
                    {isRemoving ? (
                      <span className="block w-4 h-4 border-2 border-rose-500 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>

                  {/* District Badge */}
                  {(item.farm_district || item.farm_division) && (
                    <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold text-slate-800 border border-white/50 shadow-sm flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{item.farm_district || item.farm_division}</span>
                    </div>
                  )}

                  {/* Freshness Badge */}
                  {validAge && (
                    <div className="absolute bottom-3 right-3">
                      <FreshnessBadge
                        ageInDays={ageValue}
                        maxShelfLifeDays={item.max_shelf_life_days}
                        basePrice={basePrice}
                        currentPrice={currentPrice}
                      />
                    </div>
                  )}

                  {/* Harvest Age Tag */}
                  {harvestAgeFormatted && (
                    <div className="absolute bottom-3 left-3 bg-emerald-950/80 backdrop-blur-md text-emerald-200 text-[11px] font-medium px-2.5 py-1 rounded-lg flex items-center gap-1.5 border border-emerald-500/30">
                      <Calendar className="w-3 h-3 text-emerald-400" />
                      <span>
                        {harvestAgeFormatted} {isBangla ? 'আগে' : 'ago'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Content Section */}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    {/* Farm Name */}
                    {item.farm_name && (
                      <div className="flex items-center gap-1 text-xs text-slate-500 mb-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="font-semibold text-emerald-800 truncate">
                          {item.farm_name}
                        </span>
                      </div>
                    )}

                    {/* Title */}
                    <Link
                      to={productId ? `/products/${productId}` : '/products'}
                      className="block hover:text-emerald-700 transition-colors"
                    >
                      <h3 className="font-bold text-base text-slate-900 leading-snug line-clamp-2">
                        {displayTitle}
                      </h3>
                    </Link>
                  </div>

                  {/* Price Breakdown */}
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-1.5 min-w-0">
                        {currentPrice !== null ? (
                          <span className="text-2xl font-black text-emerald-700">
                            ৳{currentPrice.toLocaleString(
                              isBangla ? 'bn-BD' : 'en-BD'
                            )}
                          </span>
                        ) : (
                          <span className="text-sm font-semibold text-slate-500">
                            {isBangla ? 'মূল্য পাওয়া যায়নি' : 'Price unavailable'}
                          </span>
                        )}

                        {item.unit && (
                          <span className="text-xs font-semibold text-slate-500">
                            / {t(item.unit) || item.unit}
                          </span>
                        )}
                      </div>

                      {hasDiscount && (
                        <span className="text-[10px] font-extrabold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full flex items-center gap-0.5 shrink-0">
                          <TrendingDown className="w-3 h-3" />
                          ৳{savings.toFixed(0)} {isBangla ? 'সাশ্রয়' : 'Off'}
                        </span>
                      )}
                    </div>

                    {/* Remove Error */}
                    {removeErrors[productId] && (
                      <div
                        role="alert"
                        className="mt-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold"
                      >
                        {removeErrors[productId]}
                      </div>
                    )}

                    {/* Cart Error */}
                    {cartErrors[productId] && (
                      <div
                        role="alert"
                        className="mt-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold"
                      >
                        {cartErrors[productId]}
                      </div>
                    )}

                    {/* Move to Cart */}
                    <button
                      type="button"
                      onClick={() => handleAddToCart(item)}
                      disabled={!productId || isAdding}
                      className={`w-full mt-3 py-2.5 px-4 rounded-xl font-extrabold text-xs flex items-center justify-center gap-2 transition-all shadow-xs disabled:opacity-60 disabled:cursor-not-allowed ${
                        isAdded
                          ? 'bg-emerald-700 text-white'
                          : 'bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white'
                      }`}
                    >
                      {isAdding ? (
                        <>
                          <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                          <span>
                            {isBangla ? 'যোগ হচ্ছে...' : 'Adding...'}
                          </span>
                        </>
                      ) : isAdded ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                          <span>{t('addedToCart')}</span>
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="w-4 h-4" />
                          <span>{t('moveToCartBtn')}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
