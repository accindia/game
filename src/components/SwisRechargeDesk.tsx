import React, { useState, useEffect } from 'react';
import {
  Zap,
  Smartphone,
  Tv,
  Receipt,
  CheckCircle2,
  AlertCircle,
  Wallet,
  ExternalLink,
  ShieldCheck,
  History,
} from 'lucide-react';
import { Member, RechargeTransaction, ServiceType, SiteConfig } from '../types';
import { StorageService, subscribeToSync } from '../services/storage';
import { apiUrl, getCachedBackendAvailability, isJsonResponse } from '../utils/apiBase';

interface SwisRechargeDeskProps {
  currentUser: Member;
  onUpdateUser: (user: Member) => void;
  onOpenVerification?: () => void;
}

const SERVICE_OPERATORS: Record<ServiceType, string[]> = {
  'Mobile Prepaid': ['Jio Prepaid', 'Airtel Prepaid', 'Vi (Vodafone Idea)', 'BSNL Prepaid'],
  'Mobile Postpaid': ['Jio Postpaid', 'Airtel Postpaid', 'Vi Postpaid', 'BSNL Postpaid'],
  'DTH Recharge': ['Tata Play', 'Airtel Digital TV', 'DishTV', 'Sun Direct', 'Videocon d2h'],
  'Electricity Bill': ['MPPKVVCL', 'MSEDCL', 'UPPCL', 'Tata Power', 'BSES', 'State Electricity Board'],
  'Fastag Recharge': ['Paytm FASTag', 'ICICI FASTag', 'HDFC FASTag', 'SBI FASTag', 'Airtel Payments Bank'],
  'Gas Cylinder': ['Indane Gas', 'HP Gas', 'Bharatgas'],
  'Water Bill': ['Municipal Water Board', 'Jal Nigam'],
  Broadband: ['JioFiber', 'Airtel Xstream Fiber', 'ACT Fibernet', 'BSNL Bharat Fiber'],
};

const DESK_SERVICE_TABS: { id: ServiceType; label: string; icon: React.ReactNode }[] = [
  { id: 'Mobile Prepaid', label: 'मोबाइल रिचार्ज', icon: <Smartphone className="w-4 h-4" /> },
  { id: 'DTH Recharge', label: 'DTH / टीवी', icon: <Tv className="w-4 h-4" /> },
  { id: 'Fastag Recharge', label: 'बिल / FASTag', icon: <Receipt className="w-4 h-4" /> },
];

const QUICK_AMOUNTS = [199, 299, 499, 749, 1499, 2999];

export const SwisRechargeDesk: React.FC<SwisRechargeDeskProps> = ({
  currentUser,
  onUpdateUser,
  onOpenVerification,
}) => {
  const [serviceType, setServiceType] = useState<ServiceType>('Mobile Prepaid');
  const [operator, setOperator] = useState<string>(SERVICE_OPERATORS['Mobile Prepaid'][0]);
  const [accountNumber, setAccountNumber] = useState<string>('');
  const [amountInput, setAmountInput] = useState<string>('299');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [isDispatching, setIsDispatching] = useState<boolean>(false);
  const [bbpsConfigured, setBbpsConfigured] = useState<boolean>(false);
  const [userTransactions, setUserTransactions] = useState<RechargeTransaction[]>(() =>
    StorageService.getTransactions().filter((t) => t.accId.toUpperCase() === currentUser.accId.toUpperCase())
  );
  const [siteConfig] = useState<SiteConfig>(() => StorageService.getSiteConfig());

  useEffect(() => {
    if (getCachedBackendAvailability() === false) return;
    fetch(apiUrl('/api/health'))
      .then((r) => (r.ok && isJsonResponse(r) ? r.json() : null))
      .then((d) => {
        if (d?.integrations?.bbpsConfigured) {
          setBbpsConfigured(true);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const syncTx = () => {
      const all = StorageService.getTransactions();
      setUserTransactions(all.filter((t) => t.accId.toUpperCase() === currentUser.accId.toUpperCase()));
    };
    syncTx();
    const unsub = subscribeToSync(syncTx);
    return () => unsub();
  }, [currentUser.accId]);

  const handleServiceTypeChange = (nextType: ServiceType) => {
    setServiceType(nextType);
    setOperator(SERVICE_OPERATORS[nextType][0]);
  };

  const parsedAmount = Math.max(0, Number(amountInput) || 0);
  const commissionPreview = Number((parsedAmount * 0.033).toFixed(2));
  const isVerifiedAccount = currentUser.status === 'verified' && currentUser.plan !== 'GAMING';

  const officialAppLink =
    (currentUser.realAppLinkApproved && currentUser.realAppLink) ||
    (siteConfig.appDownloadUrl &&
    siteConfig.appDownloadUrl !== 'https://achieversclub.in/download/acc-official-v2.apk'
      ? siteConfig.appDownloadUrl
      : '');

  const handleRecordRecharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDispatching) return;
    setErrorMsg('');
    setSuccessMsg('');

    if (!isVerifiedAccount) {
      setErrorMsg('SWIS 3.30% कमीशन वॉलेट में जोड़ने के लिए आपका मेंबरशिप प्लान (₹249) सत्यापित होना आवश्यक है।');
      return;
    }

    const cleanAcct = accountNumber.trim().replace(/\s+/g, '');
    if (serviceType === 'Mobile Prepaid' && !/^[6-9]\d{9}$/.test(cleanAcct)) {
      setErrorMsg('कृपया 10 अंकों का सही मोबाइल नंबर दर्ज करें।');
      return;
    }
    if (cleanAcct.length < 6 || cleanAcct.length > 24) {
      setErrorMsg('कृपया मान्य सब्सक्राइबर ID / नंबर (6 से 24 अक्षर) दर्ज करें।');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount < 10 || parsedAmount > 50000) {
      setErrorMsg('रिचार्ज / बिल राशि ₹10 से ₹50,000 के बीच होनी चाहिए।');
      return;
    }

    setIsDispatching(true);
    let serverReferenceId: string | undefined;
    let dispatchMode: 'live_bbps' | 'ledger_only' = 'ledger_only';

    if (getCachedBackendAvailability() !== false) {
      try {
        const resp = await fetch(apiUrl('/api/recharge/dispatch'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accId: currentUser.accId,
            serviceType,
            operator,
            accountNumber: cleanAcct,
            amount: parsedAmount,
          }),
        });
        if (resp.status !== 404 && isJsonResponse(resp)) {
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok && data?.configured) {
            setErrorMsg(data.error || 'BBPS रिचार्ज गेटवे से डिस्पैच विफल रहा। कृपया पुनः प्रयास करें।');
            setIsDispatching(false);
            return;
          }
          if (data?.referenceId) serverReferenceId = data.referenceId;
          if (data?.mode === 'live_bbps') dispatchMode = 'live_bbps';
        }
      } catch {
        // Offline / unreachable server gracefully falls back to local ledger record
      }
    }

    const tx = StorageService.addTransaction({
      accId: currentUser.accId,
      serviceType,
      operator,
      accountNumber: cleanAcct,
      amount: parsedAmount,
      commissionRate: 3.3,
      commissionEarned: commissionPreview,
      status: 'SUCCESS',
      ...(serverReferenceId ? { referenceId: serverReferenceId } : {}),
    });

    const refreshed = StorageService.getMembers().find(
      (m) => m.accId.toUpperCase() === currentUser.accId.toUpperCase()
    );
    if (refreshed) {
      onUpdateUser(refreshed);
    }

    setIsDispatching(false);
    setAccountNumber('');
    setSuccessMsg(
      dispatchMode === 'live_bbps'
        ? `✅ लाइव BBPS रिचार्ज सफल (Ref: ${tx.referenceId})! ₹${commissionPreview.toFixed(2)} (3.30%) वॉलेट व पासबुक में क्रेडिट किया गया।`
        : `✅ रिचार्ज प्रविष्टि सहेजी गई (Ref: ${tx.referenceId})! ₹${commissionPreview.toFixed(2)} (3.30%) आपकी पासबुक व वॉलेट में क्रेडिट किया गया।`
    );
  };

  return (
    <div className="space-y-5">
      {/* Official Real App Link Quick Banner */}
      {officialAppLink && (
        <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-emerald-500/30 shadow-sm">
          <div className="space-y-0.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
              ऑफिशियल ACC Real App लिंक स्वीकृत
            </span>
            <p className="text-xs sm:text-sm font-bold text-white">
              सीधे टेलीकॉम ऑपरेटर पेमेंट के लिए अपना वेरिफाइड ACC Android ऐप खोलें
            </p>
          </div>
          <a
            href={officialAppLink}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs rounded-lg inline-flex items-center gap-1.5 shrink-0 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>ACC Real App खोलें</span>
          </a>
        </div>
      )}

      {/* Verification Gate Advisory for Free / Pending Accounts */}
      {!isVerifiedAccount && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong className="block font-black">फ्री गेमिंग / असत्यापित खाता: कमीशन लॉक</strong>
              <span>
                आप नीचे 3.30% कमीशन कैलकुलेशन देख सकते हैं, परंतु वॉलेट में SWIS कमीशन क्रेडिट करने के लिए सत्यापित ₹249 मेंबरशिप सक्रिय होना आवश्यक है।
              </span>
            </div>
          </div>
          {onOpenVerification && (
            <button
              type="button"
              onClick={onOpenVerification}
              className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-black rounded-lg shrink-0 cursor-pointer"
            >
              खाता स्थिति देखें
            </button>
          )}
        </div>
      )}

      {/* Interactive SWIS Commission Desk Form */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form
          onSubmit={handleRecordRecharge}
          className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div>
              <h4 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                <Zap className="w-4 h-4 text-emerald-600" />
                <span>SWIS रिचार्ज व बिल कमीशन डेस्क (3.30%)</span>
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                अपना रिचार्ज रिकॉर्ड दर्ज करें — 3.30% कमीशन सीधा आपके वॉलेट व डिजिटल पासबुक में जुड़ता है
              </p>
            </div>
            <span className="text-xs font-mono font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded border border-emerald-200">
              ₹{currentUser.walletBalance.toFixed(2)} वॉलेट
            </span>
          </div>

          <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-[11px] text-sky-900 leading-relaxed">
            {bbpsConfigured ? (
              <span>
                <strong>⚡ लाइव BBPS मोड सक्रिय:</strong> इस डेस्क से आपका रिचार्ज सीधा ऑपरेटर BBPS API को भेजा जाता है और 3.30% कमीशन वॉलेट व पासबुक में जुड़ता है।
              </span>
            ) : (
              <span>
                <strong>ℹ️ पारदर्शिता सूचना (Ledger Mode):</strong> इस वेब डेस्क से आपकी रिचार्ज प्रविष्टि तुरंत ACC वॉलेट व डिजिटल पासबुक में रिकॉर्ड होती है और 3.30% कमीशन जुड़ता है। डायरेक्ट ऑटो-टेलीकॉम ऑपरेटर डिस्पैच एडमिन द्वारा BBPS API जोड़ने पर सक्रिय होता है।
              </span>
            )}
          </div>

          {/* Service Type Selector */}
          <div className="grid grid-cols-3 gap-2">
            {DESK_SERVICE_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleServiceTypeChange(item.id)}
                className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  serviceType === item.id
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-gray-200 hover:bg-slate-100'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">ऑपरेटर / सेवा प्रदाता</label>
              <select
                value={operator}
                onChange={(e) => setOperator(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-gray-300 rounded-xl text-slate-900 font-semibold focus:outline-none focus:border-emerald-600"
              >
                {SERVICE_OPERATORS[serviceType].map((op) => (
                  <option key={op} value={op}>
                    {op}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {serviceType === 'Mobile Prepaid'
                  ? 'मोबाइल नंबर (10 अंक)'
                  : serviceType === 'DTH Recharge'
                  ? 'सब्सक्राइबर / कार्ड ID'
                  : 'कंज्यूमर / वाहन नंबर'}
              </label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder={serviceType === 'Mobile Prepaid' ? 'उदा. 9876543210' : 'ID / नंबर दर्ज करें'}
                className="w-full px-3 py-2.5 bg-slate-50 border border-gray-300 rounded-xl text-slate-900 font-mono focus:outline-none focus:border-emerald-600"
                required
              />
            </div>

            <div className="sm:col-span-2 space-y-2">
              <label className="block font-bold text-slate-700">रिचार्ज / बिल राशि (₹)</label>
              <input
                type="number"
                min={10}
                max={50000}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-gray-300 rounded-xl text-slate-900 font-mono font-bold text-sm focus:outline-none focus:border-emerald-600"
                required
              />
              <div className="flex flex-wrap gap-1.5">
                {QUICK_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmountInput(String(amt))}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border cursor-pointer transition ${
                      parsedAmount === amt
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-gray-200 hover:bg-slate-50'
                    }`}
                  >
                    ₹{amt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isDispatching}
            className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 disabled:opacity-60 text-white font-black text-xs sm:text-sm rounded-xl shadow flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Zap className="w-4 h-4" />
            <span>
              {isDispatching
                ? bbpsConfigured
                  ? 'BBPS ऑपरेटर से रिचार्ज हो रहा है...'
                  : 'लेजर में सहेजा जा रहा है...'
                : `₹${commissionPreview.toFixed(2)} कमीशन पासबुक में दर्ज करें`}
            </span>
          </button>
        </form>

        {/* Live Calculation Preview Card */}
        <div className="bg-slate-900 text-white rounded-xl p-5 flex flex-col justify-between space-y-4 shadow-sm">
          <div className="space-y-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
              लाइव SWIS कैलकुलेशन
            </span>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span>रिचार्ज राशि:</span>
                <strong className="font-mono text-white">₹{parsedAmount.toFixed(2)}</strong>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>कमीशन दर:</span>
                <strong className="font-mono text-emerald-300">3.30% Fixed</strong>
              </div>
              <div className="border-t border-slate-700 pt-2 flex items-center justify-between">
                <span className="font-bold text-slate-200">कमाई / बचत:</span>
                <strong className="font-mono text-lg text-emerald-400">
                  +₹{commissionPreview.toFixed(2)}
                </strong>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>अनुमानित नया वॉलेट:</span>
                <strong className="font-mono text-amber-300">
                  ₹{(currentUser.walletBalance + (isVerifiedAccount ? commissionPreview : 0)).toFixed(2)}
                </strong>
              </div>
            </div>
          </div>

          <div className="bg-white/10 rounded-lg p-3 text-[11px] text-slate-200 leading-relaxed flex items-start gap-2">
            <Wallet className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <span>
              प्रत्येक दर्ज प्रविष्टि का रेफ़रेंस नंबर बनता है और पासबुक में लाइव क्रेडिट जुड़ता है।
            </span>
          </div>
        </div>
      </div>

      {/* User's Recent Logged Recharge History */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <History className="w-4 h-4 text-[#2874f0]" />
            <span>मेरा SWIS रिचार्ज एवं कमीशन इतिहास ({userTransactions.length})</span>
          </h4>
          <span className="text-xs font-bold text-emerald-700">
            कुल SWIS कमाई: ₹{(currentUser.swisEarnings || 0).toFixed(2)}
          </span>
        </div>

        {userTransactions.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            अभी तक कोई SWIS रिचार्ज रिकॉर्ड दर्ज नहीं है। ऊपर फॉर्म से पहला रिचार्ज कमीशन जोड़ें।
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-gray-200 text-slate-600 font-bold">
                <tr>
                  <th className="p-2.5">सेवा / ऑपरेटर</th>
                  <th className="p-2.5">नंबर / ID</th>
                  <th className="p-2.5">राशि</th>
                  <th className="p-2.5">3.30% कमीशन</th>
                  <th className="p-2.5">रेफ़रेंस / समय</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {userTransactions.slice(0, 15).map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="p-2.5 font-bold text-slate-800">
                      {tx.operator} <span className="text-[10px] text-slate-400">({tx.serviceType})</span>
                    </td>
                    <td className="p-2.5 font-mono text-slate-700">{tx.accountNumber}</td>
                    <td className="p-2.5 font-mono font-bold text-slate-900">₹{tx.amount.toFixed(2)}</td>
                    <td className="p-2.5 font-mono font-black text-emerald-700">
                      +₹{tx.commissionEarned.toFixed(2)}
                    </td>
                    <td className="p-2.5 text-[11px] text-slate-500">
                      <span className="font-mono font-bold text-slate-700">{tx.referenceId}</span> ·{' '}
                      {new Date(tx.timestamp).toLocaleDateString('hi-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
