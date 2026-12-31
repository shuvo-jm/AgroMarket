
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import ProductCard from '../components/ProductCard';
import { useLanguage } from '../context/LanguageContext';
import { useSocket } from '../context/SocketContext';
import {
  Search,
  Filter,
  RefreshCw,
  SlidersHorizontal,
  Sprout,
  RotateCcw
} from 'lucide-react';

// Category IDs follow SellerProductForm.jsx
const CATEGORY_MAP = {
  fruits: {
    id: 1,
    names: ['fruits', 'আম ও ফলমূল']
  },
  vegetables: {
    id: 2,
    names: ['vegetables', 'শাকসবজি']
  },
  'rice-grains': {
    id: 3,
    names: ['rice & grains', 'rice-grains', 'চাল ও খাদ্যশস্য']
  },
  spices: {
    id: 4,
    names: ['spices', 'পেঁয়াজ ও মসলা']
  },
  'dairy-eggs': {
    id: 5,
    names: ['dairy & eggs', 'dairy-eggs', 'দুগ্ধ ও ডিম']
  }
};

const normalize = (value) =>
  String(value ?? '').trim().toLocaleLowerCase();

const toFiniteNumber = (value) => {
  if (
    value === null ||
    value === undefined ||
    (typeof value === 'string' && value.trim() === '')
  ) {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const getProductPrice = (product) =>
  toFiniteNumber(product.current_dynamic_price_bdt) ??
  toFiniteNumber(product.base_price_bdt);

const getProductDiscount = (product) => {
  const basePrice = toFiniteNumber(product.base_price_bdt);
  const currentPrice = getProductPrice(product);

  if (
    basePrice === null ||
    currentPrice === null ||
    basePrice <= 0
  ) {
    return 0;
  }

  return Math.max(
    0,
    ((basePrice - currentPrice) / basePrice) * 100
  );
};

const DEFAULT_FILTERS = {
  search: '',
  category: '',
  division: '',
  sort: 'freshness',
  minPrice: '',
  maxPrice: '',
  inStockOnly: false
};

const ALLOWED_DIVISIONS = [
  'Rajshahi',
  'Rangpur',
  'Dhaka',
  'Chattogram'
];

const ALLOWED_SORTS = [
  'freshness',
  'price_asc',
  'price_desc',
  'discount'
];

const isValidPriceInput = (value) => {
  if (value === '') return true;

  const number = toFiniteNumber(value);
  return number !== null && number >= 0;
};

const getFiltersFromParams = (params) => {
  const category = params.get('category') || '';
  const division = params.get('division') || '';
  const sort = params.get('sort') || 'freshness';

  let minPrice = params.get('minPrice') || '';
  let maxPrice = params.get('maxPrice') || '';

  if (!isValidPriceInput(minPrice)) minPrice = '';
  if (!isValidPriceInput(maxPrice)) maxPrice = '';

  if (
    minPrice !== '' &&
    maxPrice !== '' &&
    Number(minPrice) > Number(maxPrice)
  ) {
    minPrice = '';
    maxPrice = '';
  }

  return {
    search: (params.get('search') || '').trim(),
    category: Object.prototype.hasOwnProperty.call(CATEGORY_MAP, category)
      ? category
      : '',
    division: ALLOWED_DIVISIONS.includes(division) ? division : '',
    sort: ALLOWED_SORTS.includes(sort) ? sort : 'freshness',
    minPrice,
    maxPrice,
    inStockOnly: params.get('inStock') === 'true'
  };
};

export default function Catalog() {
  const { t, lang } = useLanguage();
  const { socket } = useSocket();
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Draft filters: values currently selected in the form
  const [draftFilters, setDraftFilters] = useState(() =>
    getFiltersFromParams(searchParams)
  );

  // Applied filters: values currently affecting product results
  const [appliedFilters, setAppliedFilters] = useState(() =>
    getFiltersFromParams(searchParams)
  );

  const updateDraft = (key, value) => {
    setDraftFilters((previous) => ({
      ...previous,
      [key]: value
    }));
  };

  // Synchronize filters with browser back/forward navigation
  useEffect(() => {
    const urlFilters = getFiltersFromParams(searchParams);

    setDraftFilters(urlFilters);
    setAppliedFilters(urlFilters);
  }, [searchParams]);

  // Fetch all products; filtering is handled on the frontend
  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);

      const res = await axios.get('/api/products');

      const productList = Array.isArray(res.data.products)
        ? res.data.products
        : [];

      setProducts(productList);
      setError(false);
    } catch (err) {
      console.error('Error fetching catalog products:', err);
      setProducts([]);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Real-time stock updates
  useEffect(() => {
    if (!socket) return;

    socket.on('produce_stock_updated', fetchProducts);

    return () => {
      socket.off('produce_stock_updated', fetchProducts);
    };
  }, [socket, fetchProducts]);

  // Validate prices
  const minValue = draftFilters.minPrice.trim() === ''
    ? null
    : Number(draftFilters.minPrice);

  const maxValue = draftFilters.maxPrice.trim() === ''
    ? null
    : Number(draftFilters.maxPrice);

  const hasInvalidPrice =
    (minValue !== null &&
      (!Number.isFinite(minValue) || minValue < 0)) ||
    (maxValue !== null &&
      (!Number.isFinite(maxValue) || maxValue < 0));

  const hasInvalidPriceRange =
    minValue !== null &&
    maxValue !== null &&
    Number.isFinite(minValue) &&
    Number.isFinite(maxValue) &&
    minValue > maxValue;

  // Apply all active filters and sorting
  const filteredProducts = useMemo(() => {
    const {
      search,
      category,
      division,
      sort,
      minPrice,
      maxPrice,
      inStockOnly
    } = appliedFilters;

    const searchTerm = normalize(search);
    const selectedCategory = CATEGORY_MAP[category];

    const min = minPrice.trim() === '' ? null : Number(minPrice);
    const max = maxPrice.trim() === '' ? null : Number(maxPrice);

    const result = products.filter((product) => {
      // Search English title, Bangla title and category
      if (searchTerm) {
        const searchableText = [
          product.title,
          product.title_bn,
          product.category_name_en,
          product.category_name_bn
        ]
          .map(normalize)
          .join(' ');

        if (!searchableText.includes(searchTerm)) {
          return false;
        }
      }

      // Category filter
      if (selectedCategory) {
        const productCategoryId = Number(product.category_id);

        const categoryNames = [
          normalize(product.category_name_en),
          normalize(product.category_name_bn)
        ];

        const matchesCategory =
          productCategoryId === selectedCategory.id ||
          selectedCategory.names.some((name) =>
            categoryNames.includes(normalize(name))
          );

        if (!matchesCategory) {
          return false;
        }
      }

      // Division filter
      if (
        division &&
        normalize(product.farm_division) !== normalize(division)
      ) {
        return false;
      }

      // Minimum price
      const currentPrice = getProductPrice(product);

      if (
        min !== null &&
        (currentPrice === null || currentPrice < min)
      ) {
        return false;
      }

      // Maximum price
      if (
        max !== null &&
        (currentPrice === null || currentPrice > max)
      ) {
        return false;
      }

      // Stock availability
      if (inStockOnly) {
        const stock = toFiniteNumber(product.stock_quantity);

        if (stock === null || stock <= 0) {
          return false;
        }
      }

      return true;
    });

    // Sorting
    result.sort((a, b) => {
      const priceA = getProductPrice(a) ?? Infinity;
      const priceB = getProductPrice(b) ?? Infinity;

      switch (sort) {
        case 'price_asc':
          if (priceA === Infinity && priceB === Infinity) return 0;
          if (priceA === Infinity) return 1;
          if (priceB === Infinity) return -1;
          return priceA - priceB;

        case 'price_desc':
          if (priceA === Infinity && priceB === Infinity) return 0;
          if (priceA === Infinity) return 1;
          if (priceB === Infinity) return -1;
          return priceB - priceA;

        case 'discount':
          return getProductDiscount(b) - getProductDiscount(a);

        case 'freshness': {
          const ageA = toFiniteNumber(a.age_in_days);
          const ageB = toFiniteNumber(b.age_in_days);

          if (ageA === null && ageB === null) return 0;
          if (ageA === null) return 1;
          if (ageB === null) return -1;

          return ageA - ageB;
        }

        default:
          return 0;
      }
    });

    return result;
  }, [products, appliedFilters]);

  // Apply filters and update URL
  const handleApplyFilter = (e) => {
    e.preventDefault();

    if (hasInvalidPrice || hasInvalidPriceRange) {
      return;
    }

    const newParams = {};

    if (draftFilters.search.trim()) {
      newParams.search = draftFilters.search.trim();
    }

    if (draftFilters.category) {
      newParams.category = draftFilters.category;
    }

    if (draftFilters.division) {
      newParams.division = draftFilters.division;
    }

    if (draftFilters.sort !== 'freshness') {
      newParams.sort = draftFilters.sort;
    }

    if (draftFilters.minPrice.trim() !== '') {
      newParams.minPrice = draftFilters.minPrice.trim();
    }

    if (draftFilters.maxPrice.trim() !== '') {
      newParams.maxPrice = draftFilters.maxPrice.trim();
    }

    if (draftFilters.inStockOnly) {
      newParams.inStock = 'true';
    }

    setAppliedFilters({ ...draftFilters });
    setSearchParams(newParams);
  };

  // Clear all filters
  const handleClearFilters = () => {
    setDraftFilters({ ...DEFAULT_FILTERS });
    setAppliedFilters({ ...DEFAULT_FILTERS });
    setSearchParams({});
  };

  const isBangla = lang === 'bn';

  const labels = {
    search: isBangla ? 'পণ্যের নাম' : 'Product Name',
    category: isBangla ? 'ক্যাটাগরি' : 'Category',
    division: isBangla ? 'বিভাগ' : 'Division',
    sorting: isBangla ? 'পণ্যের সাজানো' : 'Sort Products',
    minPrice: isBangla ? 'সর্বনিম্ন দাম (৳)' : 'Minimum Price (৳)',
    maxPrice: isBangla ? 'সর্বোচ্চ দাম (৳)' : 'Maximum Price (৳)',
    inStock: isBangla ? 'শুধু স্টকে থাকা পণ্য' : 'In-stock products only',
    apply: isBangla ? 'ফিল্টার প্রয়োগ করুন' : 'Apply Filters',
    clear: isBangla ? 'সব ফিল্টার মুছুন' : 'Clear All Filters',
    results: isBangla ? 'ফিল্টার অনুযায়ী ফলাফল' : 'Filtered Results',
    total: isBangla ? 'মোট পণ্য' : 'Total Products',
    noMatch: isBangla
      ? 'নির্বাচিত ফিল্টার অনুযায়ী কোনো পণ্য পাওয়া যায়নি।'
      : 'No products match the selected filters.',
    invalidRange: isBangla
      ? 'সর্বনিম্ন দাম সর্বোচ্চ দামের চেয়ে বেশি হতে পারবে না।'
      : 'Minimum price cannot exceed maximum price.'
  };

  const hasPriceFilter =
    appliedFilters.minPrice.trim() !== '' ||
    appliedFilters.maxPrice.trim() !== '';

  const hasActiveFilters =
    appliedFilters.search ||
    appliedFilters.category ||
    appliedFilters.division ||
    hasPriceFilter ||
    appliedFilters.inStockOnly;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">

      {/* Header */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-emerald-100 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>{t('catalogTitle')}</span>
            <Sprout className="w-6 h-6 text-emerald-600" />
          </h1>

          <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
            {t('catalogSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="text-xs font-bold text-emerald-800 bg-emerald-50 px-4 py-2 rounded-2xl border border-emerald-200">
            {labels.total}: {products.length}
          </div>

          <div className="text-xs font-bold text-emerald-800 bg-emerald-50 px-4 py-2 rounded-2xl border border-emerald-200">
            {labels.results}: {filteredProducts.length}
          </div>
        </div>
      </div>

      {/* Advanced Filter Bar */}
      <form
        onSubmit={handleApplyFilter}
        className="bg-white p-4 sm:p-6 rounded-3xl border border-emerald-100 shadow-sm space-y-5"
      >
        <div className="flex items-center gap-2 text-emerald-800">
          <SlidersHorizontal className="w-5 h-5" />
          <h2 className="font-bold text-sm sm:text-base">
            {isBangla
              ? 'পণ্য অনুসন্ধান ও ফিল্টার'
              : 'Search & Advanced Filters'}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

          {/* Search */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-2">
              {labels.search}
            </label>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />

              <input
                type="text"
                value={draftFilters.search}
                onChange={(e) => updateDraft('search', e.target.value)}
                placeholder={t('searchProduce')}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none"
              />
            </div>
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-2">
              {labels.category}
            </label>

            <select
              value={draftFilters.category}
              onChange={(e) => updateDraft('category', e.target.value)}
              className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">{t('allCategories')}</option>
              <option value="fruits">{t('catFruits')}</option>
              <option value="rice-grains">{t('catRice')}</option>
              <option value="vegetables">{t('catVeg')}</option>
              <option value="spices">{t('catSpices')}</option>
              <option value="dairy-eggs">{t('catDairy')}</option>
            </select>
          </div>

          {/* Division */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-2">
              {labels.division}
            </label>

            <select
              value={draftFilters.division}
              onChange={(e) => updateDraft('division', e.target.value)}
              className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">{t('allDivisions')}</option>
              <option value="Rajshahi">
                {isBangla ? 'রাজশাহী বিভাগ' : 'Rajshahi Division'}
              </option>
              <option value="Rangpur">
                {isBangla ? 'রংপুর ও দিনাজপুর' : 'Rangpur & Dinajpur'}
              </option>
              <option value="Dhaka">
                {isBangla ? 'ঢাকা বিভাগ' : 'Dhaka Division'}
              </option>
              <option value="Chattogram">
                {isBangla ? 'চট্টগ্রাম বিভাগ' : 'Chattogram Division'}
              </option>
            </select>
          </div>

          {/* Sorting */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-2">
              {labels.sorting}
            </label>

            <select
              value={draftFilters.sort}
              onChange={(e) => updateDraft('sort', e.target.value)}
              className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="freshness">
                {isBangla ? 'কম সংগ্রহ বয়স আগে' : 'Lowest Harvest Age First'}
              </option>
              <option value="price_asc">{t('priceLowSort')}</option>
              <option value="price_desc">{t('priceHighSort')}</option>
              <option value="discount">{t('discountSort')}</option>
            </select>
          </div>

          {/* Minimum Price */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-2">
              {labels.minPrice}
            </label>

            <input
              type="number"
              min="0"
              step="any"
              value={draftFilters.minPrice}
              onChange={(e) => updateDraft('minPrice', e.target.value)}
              placeholder={isBangla ? 'যেমন: ৫০' : 'e.g. 50'}
              className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Maximum Price */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-2">
              {labels.maxPrice}
            </label>

            <input
              type="number"
              min="0"
              step="any"
              value={draftFilters.maxPrice}
              onChange={(e) => updateDraft('maxPrice', e.target.value)}
              placeholder={isBangla ? 'যেমন: ৫০০' : 'e.g. 500'}
              className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Stock Availability */}
          <div className="flex items-center sm:col-span-2 lg:col-span-2">
            <label className="flex items-center gap-3 cursor-pointer bg-emerald-50 border border-emerald-100 rounded-2xl px-4 py-3 w-full">
              <input
                type="checkbox"
                checked={draftFilters.inStockOnly}
                onChange={(e) =>
                  updateDraft('inStockOnly', e.target.checked)
                }
                className="w-4 h-4 accent-emerald-600"
              />

              <span className="text-xs font-bold text-emerald-800">
                {labels.inStock}
              </span>
            </label>
          </div>
        </div>

        {/* Validation */}
        {(hasInvalidPriceRange || hasInvalidPrice) && (
          <p className="text-xs font-semibold text-rose-600">
            {hasInvalidPriceRange
              ? labels.invalidRange
              : isBangla
                ? 'দাম শূন্য বা তার বেশি হতে হবে।'
                : 'Price must be zero or greater.'}
          </p>
        )}

        {/* Filter Actions */}
        <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-slate-100">
          <button
            type="submit"
            disabled={hasInvalidPriceRange || hasInvalidPrice}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-emerald-600 text-white text-xs font-bold rounded-xl hover:bg-emerald-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Filter className="w-4 h-4" />
            {labels.apply}
          </button>

          <button
            type="button"
            onClick={handleClearFilters}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-200 transition"
          >
            <RotateCcw className="w-4 h-4" />
            {labels.clear}
          </button>
        </div>
      </form>

      {/* Catalog Results */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-700">
          {labels.results}: {filteredProducts.length}
        </h2>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-80 bg-slate-200 rounded-3xl"
            />
          ))}
        </div>
      ) : error ? (
        <div className="bg-white p-12 text-center rounded-3xl border border-red-200 space-y-3">
          <RefreshCw className="w-12 h-12 text-red-500 mx-auto" />

          <h3 className="font-bold text-slate-800 text-base">
            {t('catalogErrorTitle')}
          </h3>

          <p className="text-xs text-slate-500">
            {t('catalogErrorSub')}
          </p>

          <button
            type="button"
            onClick={fetchProducts}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white text-sm font-bold rounded-xl hover:bg-emerald-700 transition"
          >
            <RefreshCw className="w-4 h-4" />
            {t('retry')}
          </button>
        </div>
      ) : filteredProducts.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((prod) => (
            <ProductCard
              key={prod.id}
              product={prod}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white p-12 text-center rounded-3xl border border-slate-200 space-y-3">
          <Sprout className="w-12 h-12 text-emerald-500 mx-auto" />

          <h3 className="font-bold text-slate-800 text-base">
            {t('noProductsFound')}
          </h3>

          <p className="text-xs text-slate-500">
            {hasActiveFilters
              ? labels.noMatch
              : t('noProductsSub')}
          </p>

          <button
            type="button"
            onClick={handleClearFilters}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white text-xs font-bold rounded-xl hover:bg-emerald-700 transition"
          >
            <RotateCcw className="w-4 h-4" />
            {labels.clear}
          </button>
        </div>
      )}
    </div>
  );
}
