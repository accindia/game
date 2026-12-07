export type ToastVariant = 'info' | 'success' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
  durationMs: number;
}

export interface ConfirmRequest {
  id: string;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  resolve: (accepted: boolean) => void;
}

type ToastListener = (toasts: ToastItem[]) => void;
type ConfirmListener = (request: ConfirmRequest | null) => void;

let activeToasts: ToastItem[] = [];
let activeConfirm: ConfirmRequest | null = null;
const toastListeners = new Set<ToastListener>();
const confirmListeners = new Set<ConfirmListener>();

function emitToasts() {
  const snapshot = [...activeToasts];
  toastListeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // ignore listener errors
    }
  });
}

function emitConfirm() {
  confirmListeners.forEach((cb) => {
    try {
      cb(activeConfirm);
    } catch {
      // ignore listener errors
    }
  });
}

export function subscribeToasts(cb: ToastListener): () => void {
  toastListeners.add(cb);
  cb([...activeToasts]);
  return () => {
    toastListeners.delete(cb);
  };
}

export function subscribeConfirm(cb: ConfirmListener): () => void {
  confirmListeners.add(cb);
  cb(activeConfirm);
  return () => {
    confirmListeners.delete(cb);
  };
}

export function dismissToast(id: string): void {
  activeToasts = activeToasts.filter((t) => t.id !== id);
  emitToasts();
}

export function showToast(
  message: string,
  variant?: ToastVariant,
  durationMs: number = 4200
): void {
  const trimmed = String(message || '').trim();
  if (!trimmed) return;

  const inferredVariant: ToastVariant =
    variant ||
    (trimmed.includes('⚠️') || trimmed.includes('अमान्य') || trimmed.includes('कृपया')
      ? 'warning'
      : trimmed.includes('❌') || trimmed.includes('त्रुटि')
      ? 'error'
      : trimmed.includes('✅') ||
        trimmed.includes('✓') ||
        trimmed.includes('सफलता') ||
        trimmed.includes('कॉपी')
      ? 'success'
      : 'info');

  const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const item: ToastItem = {
    id,
    message: trimmed,
    variant: inferredVariant,
    durationMs,
  };

  activeToasts = [item, ...activeToasts].slice(0, 4);
  emitToasts();

  if (typeof window !== 'undefined') {
    window.setTimeout(() => {
      dismissToast(id);
    }, durationMs);
  }
}

export function showConfirm(
  message: string,
  options?: { title?: string; confirmLabel?: string; cancelLabel?: string }
): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    if (activeConfirm) {
      activeConfirm.resolve(false);
    }
    activeConfirm = {
      id: `confirm-${Date.now()}`,
      title: options?.title || 'पुष्टि आवश्यक (Confirm Action)',
      message: String(message || ''),
      confirmLabel: options?.confirmLabel || 'हाँ, जारी रखें',
      cancelLabel: options?.cancelLabel || 'रद्द करें',
      resolve: (accepted: boolean) => {
        activeConfirm = null;
        emitConfirm();
        resolve(accepted);
      },
    };
    emitConfirm();
  });
}

export function resolveActiveConfirm(accepted: boolean): void {
  if (activeConfirm) {
    activeConfirm.resolve(accepted);
  }
}

export function isSafeExternalUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed, typeof window !== 'undefined' ? window.location.origin : 'https://localhost');
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

export function openExternalUrl(rawUrl: string): boolean {
  if (typeof document === 'undefined') return false;
  const trimmed = String(rawUrl || '').trim();
  if (!isSafeExternalUrl(trimmed)) {
    showToast('असुरक्षित या अमान्य लिंक को खोला नहीं जा सकता।', 'warning');
    return false;
  }
  const link = document.createElement('a');
  link.href = trimmed;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}

export function downloadHtmlFile(filename: string, htmlContent: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadPaymentScreenshotSheet(params: {
  fullName: string;
  accId: string;
  utrNumber: string;
  amount: number;
  imageUrl: string;
}): void {
  const safeImageUrl =
    params.imageUrl.startsWith('data:image/') || isSafeExternalUrl(params.imageUrl)
      ? params.imageUrl
      : '';
  const safeName = escapeHtml(params.fullName);
  const safeAccId = escapeHtml(params.accId);
  const safeUtr = escapeHtml(params.utrNumber);

  const html = `<!doctype html>
<html lang="hi">
<head>
  <meta charset="utf-8" />
  <title>Payment Receipt - ${safeAccId}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 24px; }
    .card { max-width: 720px; margin: 0 auto; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 16px; padding: 24px; }
    h1 { font-size: 20px; margin: 0 0 8px; }
    .meta { font-size: 13px; color: #334155; margin-bottom: 16px; }
    img { max-width: 100%; border-radius: 12px; border: 1px solid #e2e8f0; }
    @media print { body { background: #fff; padding: 0; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="card">
    <h1>ACC भुगतान सत्यापन रसीद (Payment Screenshot)</h1>
    <div class="meta">
      <strong>सदस्य:</strong> ${safeName} &nbsp;|&nbsp;
      <strong>ACC ID:</strong> ${safeAccId} &nbsp;|&nbsp;
      <strong>UTR:</strong> ${safeUtr} &nbsp;|&nbsp;
      <strong>राशि:</strong> ₹${Number(params.amount || 249)}
    </div>
    ${safeImageUrl ? `<img src="${escapeHtml(safeImageUrl)}" alt="Payment Screenshot" />` : '<p>भुगतान छवि उपलब्ध नहीं है।</p>'}
    <p class="no-print" style="margin-top:16px;font-size:12px;color:#475569;">प्रिंट या PDF के रूप में सहेजने के लिए Ctrl+P / Print दबाएं।</p>
  </div>
</body>
</html>`;

  downloadHtmlFile(`ACC_Payment_${params.accId || 'Receipt'}.html`, html);
  showToast('✅ पेमेंट रसीद फ़ाइल डाउनलोड हो गई है — प्रिंट/PDF के लिए इसे खोलें।', 'success');
}

export function downloadTwisLeadershipRoadmap(memberName?: string, accId?: string): void {
  const safeName = escapeHtml(memberName || 'ACC Student Leader');
  const safeId = escapeHtml(accId || 'ACC249MEMBER');
  const today = new Date().toLocaleDateString('hi-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const html = `<!doctype html>
<html lang="hi">
<head>
  <meta charset="utf-8" />
  <title>ACC TWIS ₹150 Leadership Roadmap - ${safeId}</title>
  <style>
    body { font-family: 'Segoe UI', system-ui, sans-serif; margin: 0; padding: 28px; background: #f1f5f9; color: #0f172a; line-height: 1.55; }
    .sheet { max-width: 820px; margin: 0 auto; background: #fff; border-radius: 18px; border: 2px solid #2874f0; overflow: hidden; box-shadow: 0 12px 30px rgba(15,23,42,0.1); }
    .hero { background: linear-gradient(135deg, #1e3a8a, #2874f0); color: #fff; padding: 24px 28px; }
    .hero h1 { margin: 0 0 6px; font-size: 22px; }
    .hero p { margin: 0; font-size: 13px; color: #dbeafe; }
    .body { padding: 24px 28px; }
    .meta { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 12px; padding: 12px 16px; font-size: 13px; margin-bottom: 20px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
    h2 { font-size: 16px; color: #1e3a8a; border-bottom: 2px solid #e2e8f0; padding-bottom: 6px; margin-top: 22px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
    th, td { border: 1px solid #cbd5e1; padding: 9px 12px; text-align: left; }
    th { background: #f8fafc; font-weight: 700; }
    .tip { background: #ecfdf5; border-left: 4px solid #059669; padding: 12px 14px; border-radius: 8px; font-size: 13px; margin-top: 14px; }
    @media print { body { background: #fff; padding: 0; } .sheet { box-shadow: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="hero">
      <h1>🏆 ACC TWIS ₹150 डायरेक्ट इनकम व 100-स्टूडेंट लीडरशिप रोडमैप</h1>
      <p>Achievers Club Community (ACC) · Start Young, Retire Young · Official Student Growth Blueprint</p>
    </div>
    <div class="body">
      <div class="meta">
        <span><strong>सदस्य नाम:</strong> ${safeName}</span>
        <span><strong>ACC ID:</strong> ${safeId}</span>
        <span><strong>तारीख:</strong> ${escapeHtml(today)}</span>
      </div>

      <h2>1. चरणबद्ध 90-दिवसीय रेफरल कमाई लक्ष्य (TWIS Milestones)</h2>
      <table>
        <thead>
          <tr><th>चरण</th><th>रेफरल लक्ष्य</th><th>डायरेक्ट बोनस (₹150/सदस्य)</th><th>मासिक SWIS बचत अनुमान</th></tr>
        </thead>
        <tbody>
          <tr><td>सप्ताह 1–2 (Starter)</td><td>5 दोस्त / सहपाठी</td><td>₹750 सीधा बैंक/UPI में</td><td>₹200 – ₹450 बचत</td></tr>
          <tr><td>माह 1 (Campus Leader)</td><td>15 सक्रिय छात्र</td><td>₹2,250 सीधा पेआउट</td><td>₹800+ नियमित आय</td></tr>
          <tr><td>माह 2 (City Ambassador)</td><td>40 छात्र नेटवर्क</td><td>₹6,000 सीधा पेआउट</td><td>₹2,000+ बचत</td></tr>
          <tr><td>माह 3 (ACC Star 100)</td><td>100 सत्यापित छात्र</td><td>₹15,000 कुल डायरेक्ट बोनस</td><td>₹4,500+ लाइफटाइम नेटवर्क</td></tr>
        </tbody>
      </table>

      <h2>2. कॉलेज व सोशल सर्किल में शेयर करने की 4-स्टेप रणनीति</h2>
      <ol style="font-size:13.5px;padding-left:20px;">
        <li><strong>खुद का अनुभव साझा करें:</strong> पहले अपना ₹299/₹749 का मोबाइल या DTH रिचार्ज करके 3.30% कमीशन (SWIS बचत) लाइव दिखाएं।</li>
        <li><strong>अपना डिजिटल ID कार्ड और QR दिखाएं:</strong> ACC डैशबोर्ड से अपना Two-Sided Digital ID Card डाउनलोड करें और विश्वास बनाएं।</li>
        <li><strong>सही ग्रुप तक पहुंचें:</strong> कॉलेज हॉस्टल, कोचिंग ग्रुप, WhatsApp स्टेटस और टेलीग्राम स्टडी चैनल्स में कैलकुलेटर लिंक शेयर करें।</li>
        <li><strong>पेरेंट्स अकाउंट विकल्प बताएं:</strong> छात्रों को बताएं कि खुद का बैंक न होने पर माता-पिता का UPI भी 100% मान्य है।</li>
      </ol>

      <div class="tip">
        <strong>💡 प्रो टिप (Pro Tip):</strong> प्रतिदिन केवल 2 नए छात्रों को Live Commission Calculator से PhonePe/GPay बनाम ACC (3.30% बचत) का अंतर समझाएं — महीने में 15–25 सक्रिय जॉइनिंग आसानी से पूरी होती हैं।
      </div>
    </div>
  </div>
</body>
</html>`;

  downloadHtmlFile(`ACC_TWIS_Leadership_Roadmap_${accId || 'Guide'}.html`, html);
  showToast('✅ TWIS 100-स्टूडेंट लीडरशिप रोडमैप डाउनलोड हो गया!', 'success');
}
