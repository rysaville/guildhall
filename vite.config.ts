import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// The build is one self-contained index.html, so the prototype can be opened or shared anywhere.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
});
