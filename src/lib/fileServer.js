// Cloudflare R2. The card videos are requested here directly: browsers ask for
// them in ranges, and Netlify sometimes answers those with the text of its
// redirect instead of the file. Use only addresses that public/_redirects also names.
export const FILE_SERVER = 'https://icue-files.skycastle3-fc2.workers.dev'
