import worker from '../_worker.js';

export const config = { runtime: 'edge' };

export default async function handler(request) {
  return worker.fetch(request, {
    ASSETS: {
      fetch: (assetRequest) => fetch(assetRequest)
    }
  });
}
