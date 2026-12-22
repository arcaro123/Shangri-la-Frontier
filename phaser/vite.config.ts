import {defineConfig} from 'vite';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

// The Pages/normal bundle never resolves or ships the private tool module.
const owner=fileURLToPath(new URL('./src/lab/workbench.ts',import.meta.url));
const lab=process.env.VITE_VORTEX_LAB==='1';
if(lab&&!existsSync(owner))throw Error('The local laboratory source is not installed.');
export default defineConfig({base:'./',build:{outDir:'dist',sourcemap:true},
  resolve:{alias:{'@vortexLab':lab?owner:fileURLToPath(new URL('./src/lab/disabled.ts',import.meta.url))}}});
