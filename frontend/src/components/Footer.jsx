
import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sprout,
  ShieldCheck,
  Truck,
  RefreshCw,
  MapPin,
  ShoppingBag,
  Users,
  Heart
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function Footer() {
  const { lang } = useLanguage();
  const isBangla = lang === 'bn';
  const currentYear = new Date().getFullYear();

  const features = [
    {
      icon: ShieldCheck,
      title: isBangla ? 'সরাসরি কৃষকের কাছ থেকে' : 'Direct from Farmers',
      description: isBangla
        ? 'কৃষক ও ক্রেতার মধ্যে সরাসরি সংযোগ'
        : 'Connecting farmers and buyers directly'
    },
    {
      icon: Truck,
      title: isBangla ? 'সহজ পণ্য সংগ্রহ' : 'Convenient Produce Collection',
      description: isBangla
        ? 'পণ্য সংগ্রহ ও ডেলিভারির সুবিধা'
        : 'Convenient produce collection and delivery'
    },
    {
      icon: RefreshCw,
      title: isBangla ? 'রিয়েল-টাইম মূল্য ব্যবস্থা' : 'Real-Time Pricing',
      description: isBangla
        ? 'ফসলের বয়স অনুযায়ী মূল্য পরিবর্তন'
        : 'Prices adjust according to produce age'
    },
    {
      icon: Users,
      title: isBangla ? 'কৃষক ও ক্রেতার মার্কেটপ্লেস' : 'Farmer & Buyer Marketplace',
      description: isBangla
        ? 'একটি প্ল্যাটফর্মে কৃষক ও ক্রেতা'
        : 'Farmers and buyers on one platform'
    }
  ];

  const regions = [
    isBangla ? 'রাজশাহী বিভাগ' : 'Rajshahi Division',
    isBangla ? 'রংপুর ও দিনাজপুর' : 'Rangpur & Dinajpur',
    isBangla ? 'বগুড়া জেলা' : 'Bogura District',
    isBangla ? 'পাবনা জেলা' : 'Pabna District',
    isBangla ? 'ঢাকা বিভাগ' : 'Dhaka Division'
  ];

  return (
    <footer className="bg-emerald-950 text-emerald-100 pt-14 pb-8 border-t border-emerald-900 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Feature Highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pb-12 border-b border-emerald-900/80">
          {features.map((feature, index) => {
            const Icon = feature.icon;

            return (
              <div
                key={index}
                className="flex items-center gap-4 p-4 rounded-2xl bg-emerald-900/40 border border-emerald-800/50 hover:bg-emerald-900/70 transition-colors"
              >
                <div className="w-12 h-12 shrink-0 rounded-xl bg-emerald-600/30 flex items-center justify-center text-emerald-400">
                  <Icon className="w-6 h-6" />
                </div>

                <div>
                  <h4 className="font-bold text-white text-sm">
                    {feature.title}
                  </h4>

                  <p className="text-xs text-emerald-300 mt-1">
                    {feature.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Main Footer Columns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 py-12">

          {/* Brand Information */}
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center gap-3 group">
              <div className="w-11 h-11 rounded-xl bg-emerald-600 flex items-center justify-center text-white group-hover:bg-emerald-500 transition-colors">
                <Sprout className="w-7 h-7" />
              </div>

              <span className="text-xl font-black text-white">
                AgroMarket BD
              </span>
            </Link>

            <p className="text-xs text-emerald-300/90 leading-relaxed">
              {isBangla
                ? 'AgroMarket বাংলাদেশের কৃষক ও ক্রেতাদের জন্য একটি ডিজিটাল কৃষি মার্কেটপ্লেস। এখানে কৃষকরা সরাসরি তাদের উৎপাদিত ফসল ক্রেতাদের কাছে তুলে ধরতে পারেন।'
                : 'AgroMarket is a digital agricultural marketplace connecting farmers and buyers in Bangladesh. Farmers can showcase their produce directly to customers.'}
            </p>

            <div className="flex items-start gap-2 text-xs font-semibold text-emerald-400">
              <MapPin className="w-4 h-4 shrink-0 mt-0.5" />

              <span>
                {isBangla
                  ? 'ঢাকা • রাজশাহী • রংপুর • বগুড়া • দিনাজপুর • পাবনা'
                  : 'Dhaka • Rajshahi • Rangpur • Bogura • Dinajpur • Pabna'}
              </span>
            </div>
          </div>

          {/* Agricultural Regions */}
          <div>
            <h4 className="text-white font-bold text-sm mb-5 border-l-4 border-emerald-500 pl-3">
              {isBangla ? 'কৃষি অঞ্চলসমূহ' : 'Agricultural Regions'}
            </h4>

            <ul className="space-y-3 text-xs text-emerald-300">
              {regions.map((region, index) => (
                <li key={index}>
                  <Link
                    to="/#divisions"
                    className="hover:text-white hover:translate-x-1 inline-block transition-all"
                  >
                    {region}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-white font-bold text-sm mb-5 border-l-4 border-emerald-500 pl-3">
              {isBangla ? 'দ্রুত লিংক' : 'Quick Links'}
            </h4>

            <ul className="space-y-3 text-xs text-emerald-300">
              <li>
                <Link to="/" className="hover:text-white transition-colors">
                  {isBangla ? 'হোম পেজ' : 'Home'}
                </Link>
              </li>

              <li>
                <Link to="/products" className="hover:text-white transition-colors">
                  {isBangla ? 'পণ্যের ক্যাটালগ' : 'Product Marketplace'}
                </Link>
              </li>

              <li>
                <Link to="/register" className="hover:text-white transition-colors">
                  {isBangla ? 'নতুন অ্যাকাউন্ট তৈরি' : 'Create an Account'}
                </Link>
              </li>

              <li>
                <Link to="/login" className="hover:text-white transition-colors">
                  {isBangla ? 'লগইন করুন' : 'Login'}
                </Link>
              </li>
            </ul>
          </div>

          {/* Marketplace Information */}
          <div>
            <h4 className="text-white font-bold text-sm mb-5 border-l-4 border-emerald-500 pl-3">
              {isBangla ? 'মার্কেটপ্লেস' : 'Marketplace'}
            </h4>

            <p className="text-xs text-emerald-300 leading-relaxed mb-5">
              {isBangla
                ? 'তাজা কৃষিপণ্য খুঁজুন, পণ্যের বিস্তারিত দেখুন এবং সরাসরি কৃষকের কাছ থেকে কেনাকাটা শুরু করুন।'
                : 'Explore fresh agricultural produce, view product details and start shopping directly from farmers.'}
            </p>

            <Link
              to="/products"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              {isBangla ? 'পণ্য দেখুন' : 'Explore Products'}
            </Link>
          </div>
        </div>

        {/* Copyright */}
        <div className="pt-7 border-t border-emerald-900/60 text-center text-xs text-emerald-400/80 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>
            © {currentYear} AgroMarket Bangladesh.{' '}
            {isBangla ? 'সর্বস্বত্ব সংরক্ষিত।' : 'All rights reserved.'}
          </p>

          <p className="flex items-center gap-1">
            {isBangla
              ? 'বাংলাদেশের কৃষকদের সম্মানে নির্মিত'
              : 'Made with respect for Bangladeshi farmers'}
            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
          </p>
        </div>

      </div>
    </footer>
  );
}
