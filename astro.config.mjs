import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Su GitHub Pages il sito è su /Recomp360/, su Netlify sulla root /
const isGitHubActions = process.env.GITHUB_ACTIONS === 'true';

// Sulle anteprime Netlify (deploy preview / branch deploy) il sito usa il proprio
// indirizzo, così le immagini delle anteprime social puntano a file che esistono.
// In produzione resta www.recomp360.it.
const netlifyPreviewUrl =
  process.env.CONTEXT && process.env.CONTEXT !== 'production'
    ? process.env.DEPLOY_PRIME_URL
    : undefined;

export default defineConfig({
  output: 'static',
  site: isGitHubActions
    ? 'https://micheler2d.github.io'
    : netlifyPreviewUrl || 'https://www.recomp360.it',
  base: isGitHubActions ? '/Recomp360/' : '/',
  integrations: [
    sitemap({
      // Escludi le pagine noindex (privacy, grazie) e il 404
      filter: (page) =>
        !/\/(privacy|grazie|grazie-reformer)\/?$/.test(page),
    }),
  ],
});
