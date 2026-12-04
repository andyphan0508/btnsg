import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // Dashboard được phục vụ tại /admin của trang landing (cùng một project Cloudflare Pages).
  base: "/admin/",
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Thư viện tách tệp riêng: mỗi lần deploy chỉ mã dashboard đổi tên (hash), React/Supabase giữ nguyên
        // nên trình duyệt dùng lại bản đã lưu thay vì tải lại ~400 KB.
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run\/router)\//.test(id)) return "react";
          if (/node_modules\/(@supabase\/|iceberg-js\/|tslib\/)/.test(id)) return "supabase";
          if (id.includes("node_modules/react-icons/")) return "icons";
          return undefined;
        },
      },
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:5080",
        changeOrigin: true,
      },
    },
  },
});
