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
    "revision": "186944fbd0243f956043a388594a077b"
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
    "url": "assets/vendor-firebase-CEGN67uf.js",
    "revision": null
  }, {
    "url": "assets/vendor-charts-BkJ7oON-.js",
    "revision": null
  }, {
    "url": "assets/storage-BrzS_8_u.js",
    "revision": null
  }, {
    "url": "assets/rolldown-runtime-hePW80VL.js",
    "revision": null
  }, {
    "url": "assets/jsx-dev-runtime-Ck0KoBv_.js",
    "revision": null
  }, {
    "url": "assets/index-Co__6GnH.css",
    "revision": null
  }, {
    "url": "assets/index-BtVZzTaj.js",
    "revision": null
  }, {
    "url": "assets/idCardGenerator-DrPhSUCi.js",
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
    "url": "assets/apiBase-CN5resx7.js",
    "revision": null
  }, {
    "url": "assets/WeeklyRewardsModal-CrAOqZlA.js",
    "revision": null
  }, {
    "url": "assets/VideoTrainingModal-T7BbzORL.js",
    "revision": null
  }, {
    "url": "assets/UserGuidelines-BaCZJlAD.js",
    "revision": null
  }, {
    "url": "assets/UserDashboard-CCfYWzx7.js",
    "revision": null
  }, {
    "url": "assets/StudentPortalGate-DrWD9W6m.js",
    "revision": null
  }, {
    "url": "assets/SponsorRegisterMemberModal-DmVfZiwp.js",
    "revision": null
  }, {
    "url": "assets/SampurnPanchangModal-r33KmvTv.js",
    "revision": null
  }, {
    "url": "assets/RegistrationModal-BB9AJEKt.js",
    "revision": null
  }, {
    "url": "assets/ReferAndEarnModal-DhPOfPeZ.js",
    "revision": null
  }, {
    "url": "assets/RealTimeGameBoards-_ueIxfCD.js",
    "revision": null
  }, {
    "url": "assets/PromotionBrandingHub-BRvFEd1C.js",
    "revision": null
  }, {
    "url": "assets/PrivateChatBox-BAb_sBNI.js",
    "revision": null
  }, {
    "url": "assets/PlayerGrowthHub-CWcbk00Q.js",
    "revision": null
  }, {
    "url": "assets/PartyRoomView-ColMC1LZ.js",
    "revision": null
  }, {
    "url": "assets/PartyClubAndGamesHub-r_XZ3MGd.js",
    "revision": null
  }, {
    "url": "assets/OfficialPaymentSystem-CMwpKafd.js",
    "revision": null
  }, {
    "url": "assets/MultiplayerGamesArena-CX8XM4fR.js",
    "revision": null
  }, {
    "url": "assets/MomentsFeed-BeeT7taH.js",
    "revision": null
  }, {
    "url": "assets/MandatoryPasswordUpdateModal-Dgw4jPcc.js",
    "revision": null
  }, {
    "url": "assets/LoginModal-CEG1vqY_.js",
    "revision": null
  }, {
    "url": "assets/LegalPages-BEITcr8G.js",
    "revision": null
  }, {
    "url": "assets/ImageCropperModal-DvhEzMqM.js",
    "revision": null
  }, {
    "url": "assets/IdCardAccessGate-2IBcj47j.js",
    "revision": null
  }, {
    "url": "assets/EntertainmentServicesTab-dHcOQBAp.js",
    "revision": null
  }, {
    "url": "assets/DigitalIdCard-C1zkvtCT.js",
    "revision": null
  }, {
    "url": "assets/DeviceKickoutAlertModal-Hd5WsA9B.js",
    "revision": null
  }, {
    "url": "assets/CommissionCalculator-j4fWPL01.js",
    "revision": null
  }, {
    "url": "assets/BackgroundCustomizerModal-DrwXCqFM.js",
    "revision": null
  }, {
    "url": "assets/AvatarWith3DFrame-BI4FDkeB.js",
    "revision": null
  }, {
    "url": "assets/AdminPanel-DQyzarAp.js",
    "revision": null
  }, {
    "url": "assets/AccChatAndHelpHub-hmC4DXxK.js",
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
