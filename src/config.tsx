import Head from 'next/head';

/**
 * Document head for the local UI.
 *
 * StarBloom is a developer tool served from `127.0.0.1` by the CLI: it is never
 * a public website, so SEO, OpenGraph/Twitter cards, crawler directives and PWA
 * metadata (manifest, theme-color for install banners) are out of scope — see
 * "No SEO, No PWA, Offline-First" in AGENTS.md. What remains here is only what a
 * local tab needs: a title, the icon set and a sane viewport.
 *
 * The tab title is the app name; pages that want a specific label (Timeline,
 * Settings, Video Studio) pass it through `pageProps.title`.
 */

const titleDefault = 'StarBloom';
const author = 'Daniel Allegretti';

export default function Header({ title = titleDefault }: { title?: string }) {
  return (
    <Head>
      <title>{title}</title>
      <meta charSet='utf-8' />
      <meta name='author' content={author} />
      <meta name='viewport' content='width=device-width, minimum-scale=1, initial-scale=1.0' />

      {/* Icons: the only head metadata a locally-served tab actually uses. */}
      <link rel='icon' type='image/svg+xml' href='/img/logo.svg' />
      <link rel='icon' type='image/png' sizes='32x32' href='/icons/favicon-32x32.png' />
      <link rel='icon' type='image/png' sizes='16x16' href='/icons/favicon-16x16.png' />
      <link rel='icon' href='/icons/favicon.ico' />
      <link rel='apple-touch-icon' sizes='180x180' href='/icons/apple-touch-icon.png' />
      <link rel='mask-icon' href='/icons/safari-pinned-tab.svg' color='#38f878' />
    </Head>
  );
}
