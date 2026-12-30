# ICUE — React landing page

A standalone React 19 and Vite landing page using ICUE's existing content and imagery.

## Development

```sh
npm ci
npm run dev
npm run build
```

The dev server prefers `http://127.0.0.1:5188` and prints an alternative port if that port is busy. Production output is in `dist/`.

## Content and languages

Refresh the portable snapshot from the existing Vietnamese repository:

```sh
npm run sync:content
# Or:
node scripts/sync-content.mjs /absolute/path/to/ICUE-mainsite-vn
```

The original project is not modified. The sync imports all six existing translations (`vi`, `en`, `de`, `fr`, `ko`, `ja`) for projects, service descriptions, profiles, FAQs, and platform links, including five experts and four staff members. The logo is the existing `logoIcons/original_logo.png` asset. Landing-page headings and controls are translated in `src/i18n/messages.js`. Japanese and Korean use the existing self-hosted Noto Sans subsets; Latin-script languages use Archivo.

Language selection updates `?lang=` and the shared `icue_news_lang` storage key. Main-site links use the canonical `https://vi.icue.vn` origin and carry both `lang` and the selected `theme=light` or `theme=dark`. The HR and Contract links retain their portal hosts and carry the selected theme. External links, mail/telephone actions, and in-page anchors remain unchanged. Theme detection accepts an incoming URL preference, for that visit only, before checking `icue-landing-theme`. Without either, the page follows the visitor's clock: light from 6:00 to 18:00 and dark at night, switching by itself while it is open. The theme button steps through automatic, light and dark. Open landing tabs also react to saved theme changes.

The main-site receiver seeds its existing Home, About/shared-page, Our Work, and Newsroom preferences before rendering. People pages also honor the incoming theme, including a static dark palette when background animation is disabled. Portal receivers accept the same query parameter. The legacy hash-route forwarder preserves explicit theme and language parameters and supplies the saved theme when needed. Browser referrer headers continue to identify the originating page; they are not forged as destination URLs.

Run `node --test tests/navigationPreferences.test.js` to check all six locales, both themes, portal URLs, document downloads, and every Netlify redirect target.

The palettes live in `src/theme-tokens.css`. The dark one uses the main site's navy. Text, surfaces, icons, borders, button states, dialogs, the navigation rail, and the platform tiles use semantic colors for both themes.

Content sources include:

- `home-app/src/locales/*.json` and `home-app/src/data/pastProjectsContent.js`
- `ourwork-app/src/data/ourWorkScopes.js`
- `people-app/src/data/people.json`
- `shared/faq-content/content/*.js`
- `shared/app-switcher/appLinks.js`
- `contact-app/src/data/contactChannels.js`
- The existing project, office, community, service, portrait, logo, and font assets

Projects use images from their corresponding galleries. Establishment date and staff count come from the original About content.

The dedicated `#founder` section closes the main page, after the platforms and before the footer. It presents Dr. Phạm Sỹ Liêm (1931–2018), founder and first director of ICUE, through an eight-chapter biography. The chapters cover his origins, engineering education, public service and federation leadership, both research institutes, urban policy contributions, Người Đô Thị and editorial work, his final scholarly book, and colleagues’ personal recollections. The full narrative in all six languages lives in `src/data/founderBiography.js`; identity and photograph metadata live in `src/data/founderContent.js`. A link opens the 30 November 2019 Người Đô Thị remembrance, [Nghĩ về một người cống hiến](https://nguoidothi.net.vn/nghi-ve-mot-nguoi-cong-hien-21097.html).

`src/components/Stepper.jsx` implements the supplied `Stepper` / `Step` interface as a vertical accordion reader: numbered sections, clickable chapter headings, Back and Continue controls, completion callbacks, animated expansion, keyboard heading navigation, inactive-panel focus exclusion and reduced-motion support. The final action keeps the last chapter available. The component uses the React Bits Stepper interface and existing license notice, with ICUE theme colors and responsive reading typography.

The section starts with text only. In the policy chapter, opening the 2017 event reveals the VTV1 television interview (`dr.phamsyliem_1.jpg`, retained as `pham-sy-liem-portrait.jpg`). In the editorial chapter, opening the 2018 event reveals a meeting with editorial colleagues, one of his final documented editorial meetings (`dr.phamsyliem_2.jpg`, retained as `pham-sy-liem-meeting.jpg`). Photos mount only for the active chapter and an explicitly opened event; changing chapters closes the photo. Dates and contexts were confirmed by the user and are included in all six languages. The supplied images are preserved, including the user's later image updates.

Leadership additions live in `src/data/leadershipContent.js`, separately from the imported snapshot so `sync:content` preserves them. The people section shows the 2022–2027 appointments announced on 14 March 2024, including Dr. Nguyễn Hồng Hạnh’s reappointment under Decision 19/QĐ-THXDVN and the three deputy directors named in that announcement. The existing directory is retained; the dated announcement is not treated as an exhaustive later staff roster. Hạnh’s profile adds her research perspective from the 20 October 2020 interview; her profile and the existing profiles of Trần Quốc Toản and Trần Thị Lan Anh include linked appointment details. Both additions support all six languages and the light and dark palettes.

Leadership sources:

- [Tổng hội Xây dựng Việt Nam — appointment announcement, 14 March 2024](https://tonghoixaydung.vn/bo-nhiem-ts-nguyen-hong-hanh-giu-chuc-vien-truong-vien-nghien-cuu-kinh-te-xay-dung-va-do-thi.html)
- [Kinh tế xanh — interview with Dr. Nguyễn Hồng Hạnh, 20 October 2020](https://kinhtexanh.vn/ts-nguyen-hong-hanh-phu-nu-la-dong-luc-lon-cho-su-phat-trien-14752.html)


The cover shows [React Bits' Topography](https://reactbits.dev/backgrounds/topography), a landscape of contour lines drawn with WebGL 2 and no extra packages. The land drifts slowly, rises under the pointer, and a click or tap sends a ring of light across it. `src/components/Topography.jsx` is the unchanged upstream source; the ICUE settings are in `src/components/HeroTopography.jsx`: green ink on the light theme, glowing lines on the dark one, and fewer lines on phones. It draws only while it is in view. With reduced motion it is a still picture, and without WebGL 2 its plain background remains. Cover links and the caption stay accessible above it.

## Menu and interactions

The hamburger opens [React Bits' Staggered Menu](https://reactbits.dev/components/staggered-menu), adapted from its JavaScript/CSS source. The original layered slide and staggered text animation use GSAP. ICUE additions include the external rail trigger, native dialog focus containment, Escape and backdrop dismissal, closing on navigation, reduced-motion support, localized controls, and theme styling. The upstream copyright and permission notice is retained in [licenses/react-bits.md](licenses/react-bits.md).

The menu has six links in every language: Discover (the main website), Expertise, Projects, Our people, Newsroom, and Our founder. Its two-line icon morphs into an X and reverses on dismissal, with reduced-motion support.

The page retains service and value accordions, project selection, team filters and profile dialogs, and FAQs. The news section and large closing contact callout have been removed. Actual contact information is available in the compact footer.

All four values use the About page's optimized Accordion Gallery: four event photos for “Grounded in science” and three assigned photos each for “People at the centre,” “Connected for progress,” and “A sustainable outlook.” Originals are copied from the mainsite without changing the source files. The component retains responsive measurement, serial background prefetch, available blur placeholders, hover/focus animation, and the full-size viewer. Every assigned photo remains available on compact screens. The landing adaptation adds localized captions, alt text and viewer controls, native dialog focus containment, and a wider layout on laptops. Photo assignments and the additional captions live in `scripts/value-gallery-content.mjs`.

The three adjacent platform panels follow the additional reference design and link to Mainsite, HR, and Contract. Hovering or keyboard-focusing a panel expands its grid track while the other two contract together over the same eased transition. Mobile keeps three stacked cards. Labels and portal URLs come from the existing ICUE app switcher; the main-site link uses `vi.icue.vn` in every language. Staff portals retain their existing sign-in requirements.

Each platform card plays its supplied MP4 preview, muted, looping and inline. Vietnamese uses `public/videos/vi`; English, German, French, Korean and Japanese use `public/videos/en`. The play/pause button appears on hover or keyboard focus, and remains available on touch devices. Playback pauses offscreen or in a background tab and remembers an explicit pause until the reader resumes it. The video control and platform link are separate elements.

The cards use generated 960×540 copies with fast-start metadata: AV1 (`.av1.preview.mp4`) where the browser can play it, and H.264 (`.preview.mp4`) elsewhere or if the AV1 copy fails. Sources are attached only within 300px of the viewport; playback starts when visible. With reduced motion or data saving on, the card keeps its photo and downloads nothing until the reader presses play. The supplied recordings remain alongside those copies. Run `npm run videos:optimize` with FFmpeg installed (it needs libx264 and libsvtav1; Homebrew's build has both) to regenerate changed recordings, or append `-- --force` to rebuild every preview.

The page, including the development server, plays the previews straight from Cloudflare R2 (`src/lib/fileServer.js`). The redirects at the top of `public/_redirects` remain for pages that were opened before that change. After regenerating a preview, upload it as `landing/videos/…` as described in `cloudflare/files/README.md` of the Vietnamese main site repo. Otherwise visitors keep seeing the old one.

The navigation rail reuses the mainsite's canvas-based Star Border, including its reduced-motion and background-tab handling. An IntersectionObserver fades and hides the rail logo and text whenever either the header or footer logo is visible; the rail brand returns between those two positions. The hidden branding is replaced by a localized scroll cue with a circular reading-progress indicator. At the footer it becomes a back-to-top link; on compact screens it uses a horizontal layout.

Sites configuration publishes the separate private review copy. It does not replace the current `icue.vn` deployment.

## Performance and validation

Development and production builds regenerate independently loadable locale packs from the canonical content files. Only the chosen language loads initially; founder biographies load with the reader. The gallery and animated menu load on approach or interaction. Stable section anchors preserve direct links, and failed deferred requests have a localized retry action.

Page photos are served as AVIF, with the WebP or JPEG as the fallback, through `src/components/Photo.jsx`. A service photo downloads the first time its panel opens. The page loads Archivo subsets from `public/fonts/landing/`, which cover English, German, French and Vietnamese; the full files in `public/fonts/` are their sources. Only Japanese and Korean load the `src/cjk-*.css` font rules.

Hero avatars use 96px/144px thumbnails, directory and dialog photos use larger WebPs, and gallery previews retain separate full-size originals. Page-specific Japanese and Korean font subsets preserve variable weights, with the original font faces available for additional glyphs. Generated assets and locale packs are checked in, so ordinary builds require only Node dependencies.

Run `npm run assets:optimize` after changing source media or translations to regenerate images, Archivo and CJK subsets, then locale packs. This regeneration command requires Python with Pillow 11.3 or newer, fontTools and Brotli (`python3 -m pip install 'Pillow>=11.3' fonttools brotli`). `npm run sync:content` also performs those steps. Original portrait paths are retained as `originalPhoto`, and gallery originals as `fullImage`.

`npm test` checks navigation, the generated locale content, and that every photo and video has its generated copies. `npm run test:performance` builds the site and checks startup download budgets, deferred videos, all six languages and both themes, language-switch races, menus, galleries, founder chapters, and the hero landscape in Chrome. It then runs `tests/regressions.browser.mjs`, which covers bugs fixed earlier (hero swipes, the rail counter, the theme by local time, tabs left open across a deploy, dialog shift, reduced motion, menu contrast) and downloads that should not come back. It writes screenshots and resource measurements to a temporary directory printed at completion. Chrome must be installed; use `CHROME_PATH` for a custom executable or `PLAYWRIGHT_CHANNEL` for another installed Playwright browser channel.
# icuelandingpage
