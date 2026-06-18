import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Kurum içi (on-premise) dağıtım için: tek klasörde çalışan bağımsız sunucu.
  // `npm run build` sonrası .next/standalone klasörü herhangi bir Windows/Linux
  // sunucusunda `node server.js` ile çalışır. İnternet bağımlılığı yoktur.
  output: "standalone",

  // Sunucu tarafı uçlar (OCR vb.) için büyük dosya limiti.
  experimental: {
    serverActions: {
      bodySizeLimit: "50mb",
    },
  },
};

export default nextConfig;
