import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The page cannot render before its translation arrives. Requesting that from the
// HTML, rather than after the main script has run, saves a network round trip.
// Unknown language codes preload nothing; the app then resolves them as usual.
const preloadTranslation = {
  name: 'preload-translation',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      if (!bundle) return html
      const files = {}
      for (const { fileName } of Object.values(bundle)) {
        const locale = fileName.match(/^assets\/(?:cjk-)?(vi|en|de|fr|ko|ja)-[\w-]{8}\.(?:js|css)$/)?.[1]
        if (locale) (files[locale] ||= []).push(`/${fileName}`)
      }
      const script = `<script>var f=${JSON.stringify(files)},q=new URLSearchParams(location.search),l=q.get('lang')||q.get('site');if(!l){try{l=localStorage.getItem('icue_news_lang')}catch{}}(f[l||'vi']||[]).forEach(function(h){var e=document.createElement('link');e.href=h;if(/css$/.test(h)){e.rel='preload';e.as='style'}else{e.rel='modulepreload'}e.crossOrigin='';document.head.append(e)})</script>`
      return html.replace('<meta name="description"', `${script}\n    <meta name="description"`)
    },
  },
}

export default defineConfig({
  plugins: [react(), preloadTranslation],
  build: { target: 'es2020' },
})
