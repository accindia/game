var e=[],t=null,n=new Set,r=new Set;function i(){let t=[...e];n.forEach(e=>{try{e(t)}catch{}})}function a(){r.forEach(e=>{try{e(t)}catch{}})}function o(t){return n.add(t),t([...e]),()=>{n.delete(t)}}function s(e){return r.add(e),e(t),()=>{r.delete(e)}}function c(t){e=e.filter(e=>e.id!==t),i()}function l(t,n,r=4200){let a=String(t||``).trim();if(!a)return;let o=n||(a.includes(`⚠️`)||a.includes(`अमान्य`)||a.includes(`कृपया`)?`warning`:a.includes(`❌`)||a.includes(`त्रुटि`)?`error`:a.includes(`✅`)||a.includes(`✓`)||a.includes(`सफलता`)||a.includes(`कॉपी`)?`success`:`info`),s=`toast-${Date.now()}-${Math.random().toString(36).slice(2,6)}`;e=[{id:s,message:a,variant:o,durationMs:r},...e].slice(0,4),i(),typeof window<`u`&&window.setTimeout(()=>{c(s)},r)}function u(e,n){return new Promise(r=>{t&&t.resolve(!1),t={id:`confirm-${Date.now()}`,title:n?.title||`पुष्टि आवश्यक (Confirm Action)`,message:String(e||``),confirmLabel:n?.confirmLabel||`हाँ, जारी रखें`,cancelLabel:n?.cancelLabel||`रद्द करें`,resolve:e=>{t=null,a(),r(e)}},a()})}function d(e){t&&t.resolve(e)}function f(e){let t=String(e||``).trim();if(!t)return!1;if(t.startsWith(`/`))return!0;try{let e=new URL(t,typeof window<`u`?window.location.origin:`https://localhost`);return[`http:`,`https:`,`mailto:`,`tel:`].includes(e.protocol)}catch{return!1}}function p(e){if(typeof document>`u`)return!1;let t=String(e||``).trim();if(!f(t))return l(`असुरक्षित या अमान्य लिंक को खोला नहीं जा सकता।`,`warning`),!1;let n=document.createElement(`a`);return n.href=t,n.target=`_blank`,n.rel=`noopener noreferrer`,n.style.display=`none`,document.body.appendChild(n),n.click(),document.body.removeChild(n),!0}function m(e,t){if(typeof document>`u`)return;let n=new Blob([t],{type:`text/html;charset=utf-8`}),r=URL.createObjectURL(n),i=document.createElement(`a`);i.href=r,i.download=e,i.style.display=`none`,document.body.appendChild(i),i.click(),document.body.removeChild(i),window.setTimeout(()=>URL.revokeObjectURL(r),15e3)}function h(e){return String(e||``).replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`)}function g(e){let t=e.imageUrl.startsWith(`data:image/`)||f(e.imageUrl)?e.imageUrl:``,n=h(e.fullName),r=h(e.accId),i=`<!doctype html>
<html lang="hi">
<head>
  <meta charset="utf-8" />
  <title>Payment Receipt - ${r}</title>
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
      <strong>सदस्य:</strong> ${n} &nbsp;|&nbsp;
      <strong>ACC ID:</strong> ${r} &nbsp;|&nbsp;
      <strong>UTR:</strong> ${h(e.utrNumber)} &nbsp;|&nbsp;
      <strong>राशि:</strong> ₹${Number(e.amount||249)}
    </div>
    ${t?`<img src="${h(t)}" alt="Payment Screenshot" />`:`<p>भुगतान छवि उपलब्ध नहीं है।</p>`}
    <p class="no-print" style="margin-top:16px;font-size:12px;color:#475569;">प्रिंट या PDF के रूप में सहेजने के लिए Ctrl+P / Print दबाएं।</p>
  </div>
</body>
</html>`;m(`ACC_Payment_${e.accId||`Receipt`}.html`,i),l(`✅ पेमेंट रसीद फ़ाइल डाउनलोड हो गई है — प्रिंट/PDF के लिए इसे खोलें।`,`success`)}function _(e,t){let n=h(e||`ACC Student Leader`),r=h(t||`ACC249MEMBER`),i=`<!doctype html>
<html lang="hi">
<head>
  <meta charset="utf-8" />
  <title>ACC TWIS ₹150 Leadership Roadmap - ${r}</title>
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
        <span><strong>सदस्य नाम:</strong> ${n}</span>
        <span><strong>ACC ID:</strong> ${r}</span>
        <span><strong>तारीख:</strong> ${h(new Date().toLocaleDateString(`hi-IN`,{day:`numeric`,month:`long`,year:`numeric`}))}</span>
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
</html>`;m(`ACC_TWIS_Leadership_Roadmap_${t||`Guide`}.html`,i),l(`✅ TWIS 100-स्टूडेंट लीडरशिप रोडमैप डाउनलोड हो गया!`,`success`)}export{d as a,s as c,p as i,o as l,g as n,u as o,_ as r,l as s,c as t};