/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-a454db71'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "402b66900e731ca748771b6fc5e7a068"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "7c77761a5791fa6d3841ba19406095ff"
  }, {
    "url": "pwa-512x512.png",
    "revision": "1a2a945dae703f4dcc8e1d5290ed16fd"
  }, {
    "url": "pwa-192x192.png",
    "revision": "4c7cba9a18f077288369e44d06f83ae6"
  }, {
    "url": "index.html",
    "revision": "242b45f6e8fcce03549426e9b2e4241e"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "b8340803f3f513261e48546326e3e2e9"
  }, {
    "url": "acc_logo.svg",
    "revision": "7db244d895524b13b85b30acc58aaa5d"
  }, {
    "url": "404.html",
    "revision": "cb8fcac8453050278a603dbb500f58c9"
  }, {
    "url": "assets/vendor-ui-DuIuf2mr.js",
    "revision": null
  }, {
    "url": "assets/vendor-firebase-DkHiRFFE.js",
    "revision": null
  }, {
    "url": "assets/vendor-charts-BkJ7oON-.js",
    "revision": null
  }, {
    "url": "assets/storage-CdqUoFOs.js",
    "revision": null
  }, {
    "url": "assets/rolldown-runtime-hePW80VL.js",
    "revision": null
  }, {
    "url": "assets/jsx-dev-runtime-Ck0KoBv_.js",
    "revision": null
  }, {
    "url": "assets/index-nV5a3IsF.css",
    "revision": null
  }, {
    "url": "assets/index-BxSIM55C.js",
    "revision": null
  }, {
    "url": "assets/idCardGenerator-7xmp7_oS.js",
    "revision": null
  }, {
    "url": "assets/festivalPanchangEngine-Dc7yRur5.js",
    "revision": null
  }, {
    "url": "assets/appUrl-Dn9SxjCs.js",
    "revision": null
  }, {
    "url": "assets/appFeedback-LlcQmbuW.js",
    "revision": null
  }, {
    "url": "assets/apiBase-BZIgQ_hn.js",
    "revision": null
  }, {
    "url": "assets/WeeklyRewardsModal-COUmHYiI.js",
    "revision": null
  }, {
    "url": "assets/VideoTrainingModal-T7BbzORL.js",
    "revision": null
  }, {
    "url": "assets/UserGuidelines-CHf9mPq3.js",
    "revision": null
  }, {
    "url": "assets/UserDashboard-D7l-tDYm.js",
    "revision": null
  }, {
    "url": "assets/StudentPortalGate-CXxRTokv.js",
    "revision": null
  }, {
    "url": "assets/SponsorRegisterMemberModal-CaZ1282M.js",
    "revision": null
  }, {
    "url": "assets/SampurnPanchangModal-DCpm539z.js",
    "revision": null
  }, {
    "url": "assets/RegistrationModal-Dnz4M1w0.js",
    "revision": null
  }, {
    "url": "assets/ReferAndEarnModal-CYYLw1bR.js",
    "revision": null
  }, {
    "url": "assets/RealTimeGameBoards-CiwJBIVD.js",
    "revision": null
  }, {
    "url": "assets/PromotionBrandingHub-DG97Evrn.js",
    "revision": null
  }, {
    "url": "assets/PrivateChatBox-DkVITjAN.js",
    "revision": null
  }, {
    "url": "assets/PlayerGrowthHub-BxFw029G.js",
    "revision": null
  }, {
    "url": "assets/PartyRoomView-BZ0M0bg3.js",
    "revision": null
  }, {
    "url": "assets/PartyClubAndGamesHub-BQHRndno.js",
    "revision": null
  }, {
    "url": "assets/OfficialPaymentSystem-CMwpKafd.js",
    "revision": null
  }, {
    "url": "assets/MultiplayerGamesArena-zbQ0S55B.js",
    "revision": null
  }, {
    "url": "assets/MomentsFeed-CaiI16tZ.js",
    "revision": null
  }, {
    "url": "assets/MandatoryPasswordUpdateModal-ChC9J4TZ.js",
    "revision": null
  }, {
    "url": "assets/LoginModal-CFwJwBUy.js",
    "revision": null
  }, {
    "url": "assets/LegalPages-D6zsRSzX.js",
    "revision": null
  }, {
    "url": "assets/ImageCropperModal-DvhEzMqM.js",
    "revision": null
  }, {
    "url": "assets/IdCardAccessGate-BeMsUElI.js",
    "revision": null
  }, {
    "url": "assets/EntertainmentServicesTab-Dr4Yi7fW.js",
    "revision": null
  }, {
    "url": "assets/DigitalIdCard-D5E3yvCq.js",
    "revision": null
  }, {
    "url": "assets/DeviceKickoutAlertModal-Hd5WsA9B.js",
    "revision": null
  }, {
    "url": "assets/CommissionCalculator-j4fWPL01.js",
    "revision": null
  }, {
    "url": "assets/BackgroundCustomizerModal-QUZYBczI.js",
    "revision": null
  }, {
    "url": "assets/AvatarWith3DFrame-BI4FDkeB.js",
    "revision": null
  }, {
    "url": "assets/AdminPanel-BszGdvK0.js",
    "revision": null
  }, {
    "url": "assets/AccChatAndHelpHub-BmpAF1Uk.js",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f4c4e85f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_9d719001.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_86377fdd.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_75d44c34.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_4f5b7349.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_3458d81b.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_1a829cf7.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_0c9bfec3.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_05589598.png",
    "revision": null
  }, {
    "url": "acc_logo.jpg",
    "revision": "1c2fe177d881b8424c4e048bb4da9b79"
  }, {
    "url": "acc_logo.svg",
    "revision": "7db244d895524b13b85b30acc58aaa5d"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "b8340803f3f513261e48546326e3e2e9"
  }, {
    "url": "pwa-192x192.png",
    "revision": "4c7cba9a18f077288369e44d06f83ae6"
  }, {
    "url": "pwa-512x512.png",
    "revision": "1a2a945dae703f4dcc8e1d5290ed16fd"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "7c77761a5791fa6d3841ba19406095ff"
  }, {
    "url": "manifest.webmanifest",
    "revision": "a47294d37e0a49565874f0199813dd1e"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.StaleWhileRevalidate({
    "cacheName": "google-fonts-stylesheets",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-webfonts",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 30,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/\.(?:png|jpg|jpeg|svg|gif|webp)$/i, new workbox.CacheFirst({
    "cacheName": "acc-images-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 60,
      maxAgeSeconds: 2592000
    })]
  }), 'GET');

}));
