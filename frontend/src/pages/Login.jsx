import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  Sprout,
  Phone,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
  AlertCircle
} from 'lucide-react';

export default function Login() {
  const { loginUser, logoutUser, loading } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [activeRole, setActiveRole] = useState('buyer');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading) return;

    setErrorMessage('');

    const cleanIdentifier = identifier.trim();

    if (!cleanIdentifier || !password) {
      setErrorMessage(t('authRequiredFields'));
      return;
    }

    try {
      const res = await loginUser(cleanIdentifier, password);

      if (!res?.success || !res.user) {
        setErrorMessage(res?.message || t('authUnexpectedError'));
        return;
      }

      const actualRole =
        typeof res.user.role === 'string'
          ? res.user.role.toLowerCase()
          : '';

      // The selected login role must match the server-provided role.
      if (actualRole !== activeRole) {
        logoutUser();
        setErrorMessage(t('authRoleMismatch'));
        return;
      }

      switch (actualRole) {
        case 'buyer':
          navigate('/');
          break;

        case 'seller':
          navigate('/seller/dashboard');
          break;

        case 'admin':
          navigate('/admin/dashboard');
          break;

        default:
          logoutUser();
          setErrorMessage(t('authUnexpectedError'));
      }
    } catch {
      setErrorMessage(t('authUnexpectedError'));
    }
  };

  const handleRoleChange = (role) => {
    setActiveRole(role);
    setErrorMessage('');
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-emerald-50/50">
      <div className="max-w-md w-full space-y-8 bg-white p-8 sm:p-10 rounded-3xl border border-emerald-100 shadow-xl relative overflow-hidden">

        {/* Top Decorative Circle */}
        <div className="absolute -top-12 -right-12 w-32 h-32 bg-emerald-100 rounded-full blur-2xl opacity-60 pointer-events-none"></div>

        {/* Header */}
        <div className="text-center">
          <div className="w-16 h-16 bg-emerald-600 rounded-2xl flex items-center justify-center text-white mx-auto shadow-lg shadow-emerald-600/30 mb-4">
            <Sprout className="w-9 h-9" />
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {t('loginTitle')}
          </h2>

          <p className="mt-2 text-xs sm:text-sm text-slate-600 font-medium">
            {t('loginSubtitle')}
          </p>
        </div>

        {/* Role Switcher */}
        <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-slate-100 rounded-2xl border border-slate-200">
          <button
            type="button"
            onClick={() => handleRoleChange('buyer')}
            aria-pressed={activeRole === 'buyer'}
            className={`py-2 px-2 text-xs font-bold rounded-xl transition-all border flex items-center justify-center gap-1.5 outline-none ${
              activeRole === 'buyer'
                ? 'bg-white text-emerald-700 shadow-xs border-emerald-200'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{t('buyerTab')}</span>
          </button>

          <button
            type="button"
            onClick={() => handleRoleChange('seller')}
            aria-pressed={activeRole === 'seller'}
            className={`py-2 px-2 text-xs font-bold rounded-xl transition-all border flex items-center justify-center gap-1.5 outline-none ${
              activeRole === 'seller'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20 border-emerald-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t('farmerTab')}</span>
          </button>

          <button
            type="button"
            onClick={() => handleRoleChange('admin')}
            aria-pressed={activeRole === 'admin'}
            className={`py-2 px-2 text-xs font-bold rounded-xl transition-all border flex items-center justify-center gap-1.5 outline-none ${
              activeRole === 'admin'
                ? 'bg-slate-900 text-amber-400 shadow-xs border-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>{t('adminTab')}</span>
          </button>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 text-rose-700 p-3.5 rounded-2xl text-xs font-semibold flex items-center gap-2 animate-shake"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Login Form */}
        <form className="mt-6 space-y-5" onSubmit={handleSubmit}>

          {/* Phone / Email */}
          <div>
            <label
              htmlFor="login-identifier"
              className="block text-xs font-bold text-slate-700 mb-1.5"
            >
              {t('identifierLabel')}
            </label>

            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Phone className="w-4 h-4" />
              </div>

              <input
                id="login-identifier"
                type="text"
                name="identifier"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  setErrorMessage('');
                }}
                placeholder={t('identifierPlaceholder')}
                autoComplete="username"
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:ring-2 focus:ring-emerald-500 focus:bg-white focus:outline-none transition-all"
                required
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-bold text-slate-700 mb-1.5"
            >
              {t('passwordLabel')}
            </label>

            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock className="w-4 h-4" />
              </div>

              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrorMessage('');
                }}
                placeholder={t('passwordPlaceholder')}
                autoComplete="current-password"
                className="w-full pl-10 pr-11 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:ring-2 focus:ring-emerald-500 focus:bg-white focus:outline-none transition-all"
                required
              />

              <button
                type="button"
                onClick={() => setShowPassword((previous) => !previous)}
                aria-label={t(showPassword ? 'hidePassword' : 'showPassword')}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none focus:text-emerald-600"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl shadow-lg shadow-emerald-600/30 transition-all hover:scale-[1.01] flex items-center justify-center gap-2 group disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:scale-100"
          >
            {loading ? (
              <span>{t('processing')}</span>
            ) : (
              <>
                <span>{t('loginSubmitBtn')}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </>
            )}
          </button>
        </form>

        {/* Register Link */}
        <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-600">
          {t('newToAgroMarket')}{' '}
          <Link
            to="/register"
            className="font-bold text-emerald-600 hover:underline"
          >
            {t('createNewAccount')}
          </Link>
        </div>
      </div>
    </div>
  );
}
