
import React from 'react';
import { Link } from 'react-router-dom';
import FreshnessBadge from './FreshnessBadge';
import { useLanguage } from '../context/LanguageContext';
import {
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Star,
  Calendar
} from 'lucide-react';
import { formatHarvestAge } from '../utils/formatters';

export default function ProductCard({ product }) {
  const { t, lang } = useLanguage();

  if (!product) return null;

  const {
    id,
    title,
    title_bn,
    base_price_bdt,
    current_dynamic_price_bdt,
    unit,
    farm_name,
    farm_division,
    farm_district,
    seller_rating,
    seller_total_ratings,
    image_url,
    stock_quantity,
    age_in_days,
    max_shelf_life_days
  } = product;

  // Price calculations
  const currentPrice = parseFloat(
    current_dynamic_price_bdt || base_price_bdt
  );
  const basePrice = parseFloat(base_price_bdt);
  const hasDiscount = currentPrice < basePrice;

  // Product freshness and expiry calculations
  const ageInDays = parseFloat(age_in_days) || 0;
  const maxShelfLife = parseFloat(max_shelf_life_days) || 7;

  const isExpired = ageInDays >= maxShelfLife;
  const stockQuantity = Number(stock_quantity ?? 0);
  const isSoldOut = stockQuantity <= 0;

  // Seller rating calculations
  const rating = Number(seller_rating);
  const totalRatings = Number(seller_total_ratings);

  const hasRating =
    Number.isFinite(rating) &&
    rating > 0 &&
    Number.isFinite(totalRatings) &&
    totalRatings > 0;

  // Title translation logic
  const displayTitle =
    lang === 'bn' && title_bn ? title_bn : title;

  // Format harvest time
  const harvestTimeFormatted = formatHarvestAge(
    ageInDays,
    lang
  );

  // Localized status labels
  const newSellerLabel =
    lang === 'bn' ? 'নতুন বিক্রেতা' : 'New Seller';

  const soldOutLabel =
    lang === 'bn' ? 'স্টক শেষ' : 'Sold Out';

  const expiredLabel =
    lang === 'bn' ? 'মেয়াদ শেষ' : 'Expired';

  return (
    <div className="group bg-white rounded-3xl overflow-hidden border border-emerald-100 shadow-xs hover:shadow-xl hover:border-emerald-300 transition-all duration-300 flex flex-col justify-between">

      {/* Image Container */}
      <div className="relative h-48 sm:h-52 overflow-hidden bg-slate-100">
        <img
          src={
            image_url ||
            'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80'
          }
          alt={displayTitle}
          className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-500"
        />

        {/* Origin District Badge */}
        <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold text-slate-800 border border-white/50 shadow-sm flex items-center gap-1">
          <MapPin className="w-3.5 h-3.5 text-emerald-600" />
          <span>{farm_district || farm_division}</span>
        </div>

        {/* Freshness / Aging Discount Badge */}
        <div className="absolute top-3 right-3">
          <FreshnessBadge
            ageInDays={ageInDays}
            maxShelfLifeDays={maxShelfLife}
            basePrice={basePrice}
            currentPrice={currentPrice}
          />
        </div>

        {/* Harvest Date Tag */}
        <div className="absolute bottom-3 left-3 bg-emerald-950/80 backdrop-blur-md text-emerald-200 text-[11px] font-medium px-2.5 py-1 rounded-lg flex items-center gap-1.5 border border-emerald-500/30">
          <Calendar className="w-3 h-3 text-emerald-400" />
          <span>
            {t('harvested')}: {harvestTimeFormatted}{' '}
            {lang === 'bn' ? 'আগে' : 'ago'}
          </span>
        </div>
      </div>

      {/* Card Content Body */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>

          {/* Farm Storefront Name and Seller Rating */}
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5 gap-2">
            <span className="font-semibold text-emerald-800 truncate flex items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              {farm_name}
            </span>

            <div className="flex items-center gap-1 font-bold shrink-0">
              {hasRating ? (
                <>
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span className="text-amber-600">
                    {rating.toFixed(1)}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    ({totalRatings})
                  </span>
                </>
              ) : (
                <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-1 rounded-full">
                  {newSellerLabel}
                </span>
              )}
            </div>
          </div>

          {/* Product Title */}
          <Link
            to={`/products/${id}`}
            className="block group-hover:text-emerald-700 transition-colors"
          >
            <h3 className="font-bold text-base text-slate-900 leading-snug line-clamp-2">
              {displayTitle}
            </h3>
          </Link>
        </div>

        {/* Stock Status and Unit */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-emerald-700">
                ৳
                {lang === 'bn'
                  ? currentPrice.toLocaleString('bn-BD')
                  : currentPrice.toLocaleString('en-US')}
              </span>

              <span className="text-xs font-semibold text-slate-500">
                / {t(unit) || unit}
              </span>
            </div>

            {/* Original Price and Discount */}
            {hasDiscount && (
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-xs text-slate-400 line-through font-medium">
                  ৳
                  {lang === 'bn'
                    ? basePrice.toLocaleString('bn-BD')
                    : basePrice.toLocaleString('en-US')}
                </span>

                <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded">
                  {t('priceDrop')}
                </span>
              </div>
            )}
          </div>

          {/* Order Button / Product Availability */}
          {isExpired ? (
            <span className="px-3 py-2 bg-rose-50 text-rose-700 text-xs font-bold rounded-xl border border-rose-200">
              {expiredLabel}
            </span>
          ) : isSoldOut ? (
            <span className="px-3 py-2 bg-slate-100 text-slate-500 text-xs font-bold rounded-xl border border-slate-200">
              {soldOutLabel}
            </span>
          ) : (
            <Link
              to={`/products/${id}`}
              className="p-3 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white rounded-2xl transition-all shadow-xs flex items-center justify-center group/btn"
              title={t('orderNow')}
              aria-label={t('orderNow')}
            >
              <ShoppingBag className="w-5 h-5 group-hover/btn:scale-110 transition-transform" />
            </Link>
          )}
        </div>

        {/* Stock Quantity Footer */}
        <div className="mt-2 text-[11px] text-slate-500 font-medium flex items-center justify-between">
          <span>
            {t('stockLabel')}:{' '}
            <strong className="text-slate-700">
              {lang === 'bn'
                ? stockQuantity.toLocaleString('bn-BD')
                : stockQuantity.toLocaleString('en-US')}{' '}
              {t(unit) || unit}
            </strong>
          </span>

          <span className="text-emerald-700 font-bold text-[10px] uppercase">
            {t('directFromFarm')}
          </span>
        </div>
      </div>
    </div>
  );
}
