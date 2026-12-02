import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite is just the dev server and the build tool. This tiny config turns on
// React support. You will rarely touch this file.
export default defineConfig({
  plugins: [react()],
});
