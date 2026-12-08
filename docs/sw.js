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
    "revision": "38ae44cabec1675b14398e9a481fc7e6"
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
    "url": "assets/vendor-firebase-uS6qXfWM.js",
    "revision": null
  }, {
    "url": "assets/vendor-charts-BkJ7oON-.js",
    "revision": null
  }, {
    "url": "assets/storage-Dsj3Al4w.js",
    "revision": null
  }, {
    "url": "assets/rolldown-runtime-hePW80VL.js",
    "revision": null
  }, {
    "url": "assets/jsx-dev-runtime-Ck0KoBv_.js",
    "revision": null
  }, {
    "url": "assets/index-CZPn-PPj.css",
    "revision": null
  }, {
    "url": "assets/index-BAb_Nuxt.js",
    "revision": null
  }, {
    "url": "assets/idCardGenerator-DI8VlIrC.js",
    "revision": null
  }, {
    "url": "assets/firestore-BEfLasOy.js",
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
    "url": "assets/WeeklyRewardsModal-ipxPX9AD.js",
    "revision": null
  }, {
    "url": "assets/VideoTrainingModal-T7BbzORL.js",
    "revision": null
  }, {
    "url": "assets/UserGuidelines-BxJE8inI.js",
    "revision": null
  }, {
    "url": "assets/UserDashboard-D2PwfLPa.js",
    "revision": null
  }, {
    "url": "assets/StudentPortalGate-CWU1Hlap.js",
    "revision": null
  }, {
    "url": "assets/SponsorRegisterMemberModal-BEjad6n6.js",
    "revision": null
  }, {
    "url": "assets/SampurnPanchangModal-r33KmvTv.js",
    "revision": null
  }, {
    "url": "assets/RegistrationModal-B9ZXPaNI.js",
    "revision": null
  }, {
    "url": "assets/ReferAndEarnModal-BfRXjT5F.js",
    "revision": null
  }, {
    "url": "assets/RealTimeGameBoards-_ueIxfCD.js",
    "revision": null
  }, {
    "url": "assets/PromotionBrandingHub-BBM7d9W5.js",
    "revision": null
  }, {
    "url": "assets/PrivateChatBox-B2VNR3JA.js",
    "revision": null
  }, {
    "url": "assets/PlayerGrowthHub-DSrYBEqc.js",
    "revision": null
  }, {
    "url": "assets/PartyRoomView-mi2wSZk0.js",
    "revision": null
  }, {
    "url": "assets/PartyClubAndGamesHub-C_xxuk6k.js",
    "revision": null
  }, {
    "url": "assets/OfficialPaymentSystem-CMwpKafd.js",
    "revision": null
  }, {
    "url": "assets/MultiplayerGamesArena-CvLFs07A.js",
    "revision": null
  }, {
    "url": "assets/MomentsFeed-Dc73GXoQ.js",
    "revision": null
  }, {
    "url": "assets/MandatoryPasswordUpdateModal-DI3D6d0Z.js",
    "revision": null
  }, {
    "url": "assets/LoginModal-CExyxxqt.js",
    "revision": null
  }, {
    "url": "assets/LegalPages-CGEmZVsY.js",
    "revision": null
  }, {
    "url": "assets/ImageCropperModal-DvhEzMqM.js",
    "revision": null
  }, {
    "url": "assets/IdCardAccessGate-CIrfWVZf.js",
    "revision": null
  }, {
    "url": "assets/EntertainmentServicesTab-Dmk8SB4N.js",
    "revision": null
  }, {
    "url": "assets/DigitalIdCard-CSsCoPR9.js",
    "revision": null
  }, {
    "url": "assets/DeviceKickoutAlertModal-Hd5WsA9B.js",
    "revision": null
  }, {
    "url": "assets/CommissionCalculator-j4fWPL01.js",
    "revision": null
  }, {
    "url": "assets/BackgroundCustomizerModal-BCN5lGFG.js",
    "revision": null
  }, {
    "url": "assets/AvatarWith3DFrame-BI4FDkeB.js",
    "revision": null
  }, {
    "url": "assets/AdminPanel-DJ4uHQPZ.js",
    "revision": null
  }, {
    "url": "assets/AccChatAndHelpHub-DdfL_9w4.js",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f4c4e85f.png",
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
