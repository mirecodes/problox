import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// `npm run dev` serves the UI only. For Food Chat locally, run `npx vercel dev`,
// which serves both the UI and /api/food.
export default defineConfig({
  plugins: [react()],
});
