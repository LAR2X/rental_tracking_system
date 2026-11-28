// Vite 5 expects crypto.getRandomValues directly on node:crypto. Node 16
// exposes that method through crypto.webcrypto instead, so bridge the API
// before Vite loads. On newer Node versions this leaves crypto untouched.
import crypto from 'node:crypto';

if (typeof crypto.getRandomValues !== 'function' && crypto.webcrypto?.getRandomValues) {
  Object.defineProperty(crypto, 'getRandomValues', {
    configurable: true,
    value: crypto.webcrypto.getRandomValues.bind(crypto.webcrypto),
  });
}

await import('../node_modules/vite/bin/vite.js');
