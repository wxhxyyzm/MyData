import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// 把字符串转成安全的正则片段（域名里的 . 等字符需要转义）
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');

  // 数据接口地址来自 .env，源码与仓库里不保存任何真实服务地址。
  let apiOrigin = '';
  try {
    if (env.VITE_CLOUD_ENDPOINT) {
      apiOrigin = new URL(env.VITE_CLOUD_ENDPOINT).origin;
    }
  } catch {
    apiOrigin = '';
  }

  return {
    build: {
      // 产物目录刻意叫 site/ 而不是 dist/：dist 被 .gitignore 排除，
      // 上线时会漏传；site/ 会被正常打包上传。
      outDir: 'site',
      emptyOutDir: true,
    },
    // 预览服务需要允许反代域名访问，否则 Vite 会拒绝请求
    // （Blocked request. This host is not allowed.）
    server: {
      host: '0.0.0.0',
      port: 5190,
      allowedHosts: true,
    },
    preview: {
      host: '0.0.0.0',
      // 部署环境约定的端口；锁定端口，占用就报错而不是悄悄换，
      // 避免健康检查找不到服务
      port: 3000,
      strictPort: true,
      allowedHosts: true,
    },
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.png'],
        manifest: {
          name: 'WXH 的数据空间',
          short_name: 'WXH',
          description: '玄关 · 健身房 · 书房，一个只属于自己的记录空间',
          lang: 'zh-CN',
          theme_color: '#fafaf7',
          background_color: '#fafaf7',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/hall',
          scope: '/',
          // 实际图标是 1024x1024，声明必须与真实尺寸一致，否则安装时会被判定不匹配
          icons: [
            {
              src: 'icon.png',
              sizes: '1024x1024',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'icon.png',
              sizes: '1024x1024',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          // 未配置服务地址时不生成运行时缓存规则，避免写死任何域名。
          runtimeCaching: apiOrigin
            ? [
                {
                  urlPattern: new RegExp(`^${escapeRegExp(apiOrigin)}/.*`, 'i'),
                  handler: 'NetworkFirst',
                  options: {
                    cacheName: 'cloud-api-cache',
                    expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 },
                    // 弱网下 3 秒还没回来就先用缓存
                    networkTimeoutSeconds: 3,
                    // 只缓存成功响应，避免把 5xx/401 存下来污染离线数据
                    cacheableResponse: { statuses: [200] },
                  },
                },
              ]
            : [],
        },
      }),
    ],
  };
});
