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
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "apple-touch-icon.png",
    "revision": "7fe84bb12917afe6decce020491b6cba"
  }, {
    "url": "icon.svg",
    "revision": "de5edf4b0466656cda0a7e872f472dea"
  }, {
    "url": "index.html",
    "revision": "ae16bf40e77607376e139f7b568a1b11"
  }, {
    "url": "pwa-192x192.png",
    "revision": "d733e830ba1dc96d00cdc7d0b99cac05"
  }, {
    "url": "pwa-512x512.png",
    "revision": "fde257656a8a8cc8a761f2d5e8e8fdb9"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "8e149126bf0fd56e02361ce791cffa6e"
  }, {
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "assets/index-C5PZz8OD.js",
    "revision": null
  }, {
    "url": "assets/index-DZPRvnut.css",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "7fe84bb12917afe6decce020491b6cba"
  }, {
    "url": "icon.svg",
    "revision": "de5edf4b0466656cda0a7e872f472dea"
  }, {
    "url": "pwa-192x192.png",
    "revision": "d733e830ba1dc96d00cdc7d0b99cac05"
  }, {
    "url": "pwa-512x512.png",
    "revision": "fde257656a8a8cc8a761f2d5e8e8fdb9"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "8e149126bf0fd56e02361ce791cffa6e"
  }, {
    "url": "manifest.webmanifest",
    "revision": "c22df930460fb948fc7979ad301748a2"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/\/assets\/models\/.*\.glb$/i, new workbox.CacheFirst({
    "cacheName": "rtiqa-gltf-models-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 32,
      maxAgeSeconds: 15552000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
