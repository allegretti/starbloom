import Head from 'next/head';

/**
 * Document head for the local UI.
 *
 * Node Grove is a developer tool served from `127.0.0.1` by the CLI: it is never
 * a public website, so SEO, OpenGraph/Twitter cards, crawler directives and PWA
 * metadata (manifest, theme-color for install banners) are out of scope — see
 * "No SEO, No PWA, Offline-First" in AGENTS.md. What remains here is only what a
 * local tab needs: a title, the icon set and a sane viewport.
 *
 * The tab title is the app name; pages that want a specific label (Timeline,
 * Settings, Video Studio) pass it through `pageProps.title`.
 */

const titleDefault = 'Node Grove';
const author = 'Daniel Allegretti';

export default function Header({ title = titleDefault }: { title?: string }) {
  return (
    <Head>
      <title>{title}</title>
      <meta charSet='utf-8' />
      <meta name='author' content={author} />
      <meta name='viewport' content='width=device-width, minimum-scale=1, initial-scale=1.0' />

      {/* Icons: the only head metadata a locally-served tab actually uses. */}
      <link rel='icon' href='/icons/favicon.ico' />
      <link rel='apple-touch-icon' sizes='180x180' href='/icons/apple-touch-icon.png' />
    </Head>
  );
}
