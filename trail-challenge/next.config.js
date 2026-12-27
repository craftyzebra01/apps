/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: { root: __dirname },
  async headers() {
    return [{ source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }];
  },
};

module.exports = nextConfig;
