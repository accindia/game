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
    "revision": "7d4896ad9fcd9be8a60e26836847418b"
  }, {
    "url": "pwa-512x512.png",
    "revision": "55f41736035a4dbf86817a8c3a54720f"
  }, {
    "url": "pwa-192x192.png",
    "revision": "403a670081796a5533c46ce63356b3cb"
  }, {
    "url": "index.html",
    "revision": "3cac5008bc2fd61cc8470f65e842166f"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "1655fa5846d6d05c44912c565c3f2eae"
  }, {
    "url": "acc_logo.svg",
    "revision": "6f6b8b84c2ab862f9389cc32868c00c7"
  }, {
    "url": "404.html",
    "revision": "cb8fcac8453050278a603dbb500f58c9"
  }, {
    "url": "assets/vendor-ui-DuIuf2mr.js",
    "revision": null
  }, {
    "url": "assets/vendor-firebase-B874SPR6.js",
    "revision": null
  }, {
    "url": "assets/vendor-charts-BkJ7oON-.js",
    "revision": null
  }, {
    "url": "assets/storage-Diu-4faR.js",
    "revision": null
  }, {
    "url": "assets/rolldown-runtime-hePW80VL.js",
    "revision": null
  }, {
    "url": "assets/jsx-dev-runtime-Ck0KoBv_.js",
    "revision": null
  }, {
    "url": "assets/index-DNHDLpm3.js",
    "revision": null
  }, {
    "url": "assets/index-BvUZt65F.css",
    "revision": null
  }, {
    "url": "assets/idCardGenerator-Dm2DAw_s.js",
    "revision": null
  }, {
    "url": "assets/festivalPanchangEngine-BuJzTSeU.js",
    "revision": null
  }, {
    "url": "assets/appUrl-Dn9SxjCs.js",
    "revision": null
  }, {
    "url": "assets/appFeedback-LlcQmbuW.js",
    "revision": null
  }, {
    "url": "assets/apiBase-M5DaglHV.js",
    "revision": null
  }, {
    "url": "assets/WeeklyRewardsModal-CsrNghm1.js",
    "revision": null
  }, {
    "url": "assets/VideoTrainingModal-T7BbzORL.js",
    "revision": null
  }, {
    "url": "assets/UserGuidelines-DeV0bC7f.js",
    "revision": null
  }, {
    "url": "assets/UserDashboard-u_-iMN4I.js",
    "revision": null
  }, {
    "url": "assets/StudentPortalGate-m2g6ESq0.js",
    "revision": null
  }, {
    "url": "assets/SponsorRegisterMemberModal-D0WGpEtH.js",
    "revision": null
  }, {
    "url": "assets/SampurnPanchangModal-r33KmvTv.js",
    "revision": null
  }, {
    "url": "assets/RegistrationModal-CsOPx4WJ.js",
    "revision": null
  }, {
    "url": "assets/ReferAndEarnModal-Ard7d9Lp.js",
    "revision": null
  }, {
    "url": "assets/RealTimeGameBoards-_ueIxfCD.js",
    "revision": null
  }, {
    "url": "assets/PromotionBrandingHub-2jNNy0RN.js",
    "revision": null
  }, {
    "url": "assets/PrivateChatBox-CExav5Us.js",
    "revision": null
  }, {
    "url": "assets/PlayerGrowthHub-B-BTO7MT.js",
    "revision": null
  }, {
    "url": "assets/PartyRoomView-CUpoWqUE.js",
    "revision": null
  }, {
    "url": "assets/PartyClubAndGamesHub-Dl2ePrDv.js",
    "revision": null
  }, {
    "url": "assets/OfficialPaymentSystem-CMwpKafd.js",
    "revision": null
  }, {
    "url": "assets/MultiplayerGamesArena-Che8u14I.js",
    "revision": null
  }, {
    "url": "assets/MomentsFeed-CsL0OAxd.js",
    "revision": null
  }, {
    "url": "assets/MandatoryPasswordUpdateModal-I_YiwxZq.js",
    "revision": null
  }, {
    "url": "assets/LoginModal-CccZ6tjL.js",
    "revision": null
  }, {
    "url": "assets/LegalPages-BAuIvrAO.js",
    "revision": null
  }, {
    "url": "assets/ImageCropperModal-DvhEzMqM.js",
    "revision": null
  }, {
    "url": "assets/IdCardAccessGate-CxIXPEUY.js",
    "revision": null
  }, {
    "url": "assets/EntertainmentServicesTab-B86iCeNa.js",
    "revision": null
  }, {
    "url": "assets/DigitalIdCard-BoFfSALN.js",
    "revision": null
  }, {
    "url": "assets/DeviceKickoutAlertModal-Hd5WsA9B.js",
    "revision": null
  }, {
    "url": "assets/CommissionCalculator-j4fWPL01.js",
    "revision": null
  }, {
    "url": "assets/BackgroundCustomizerModal-0MEBUNHU.js",
    "revision": null
  }, {
    "url": "assets/AvatarWith3DFrame-BI4FDkeB.js",
    "revision": null
  }, {
    "url": "assets/AdminPanel-ChWyZcSg.js",
    "revision": null
  }, {
    "url": "assets/AccChatAndHelpHub-T-wFdvTy.js",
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
    "revision": "af21f20b51068578a15242812e9419a1"
  }, {
    "url": "acc_logo.svg",
    "revision": "6f6b8b84c2ab862f9389cc32868c00c7"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "1655fa5846d6d05c44912c565c3f2eae"
  }, {
    "url": "pwa-192x192.png",
    "revision": "403a670081796a5533c46ce63356b3cb"
  }, {
    "url": "pwa-512x512.png",
    "revision": "55f41736035a4dbf86817a8c3a54720f"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "7d4896ad9fcd9be8a60e26836847418b"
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
