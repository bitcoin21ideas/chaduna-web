# Chaduna Static Website ☕🍷

This repository contains the source code for the static website for Chaduna, a café and wine bar in Tbilisi. The site is designed for fast loading and mobile responsiveness, primarily serving as a landing page, an interactive menu, and a hub for the coworking space.

-----

## 🔗 Live Site

The project is hosted via GitHub Pages and is configured to use a custom domain.

  * **Live URL:** [`https://chaduna.com`](https://chaduna.com)

-----

## 📁 Project Structure

The project uses a standard, organized static file structure to separate content, styling, and media assets.

```text
/
├── index.html            // Main landing page/homepage (EN).
├── index_ru.html         // Main landing page/homepage (RU).
├── 404.html              // Bilingual GitHub Pages error page (noindex).
├── hub.html              // Coworking page (EN).
├── hub_ru.html           // Coworking page (RU).
├── gallery.html          // Food gallery page.
├── wine-tasting.html     // Wine tasting page (EN).
├── wine-tasting_ru.html  // Wine tasting page (RU).
├── breakfast.html        // Breakfast landing page (EN).
├── breakfast_ru.html     // Breakfast landing page (RU).
├── laptop-friendly-cafe.html    // Laptop-friendly/coworking explainer (EN).
├── laptop-friendly-cafe_ru.html // Laptop-friendly/coworking explainer (RU).
├── tbilisi-guide.html    // Tbilisi guide page (EN).
├── tbilisi-guide_ru.html // Tbilisi guide page (RU).
├── reserve.html          // Table booking page (Tally embed).
├── form-submitted.html   // Thank-you page after a booking request (noindex).
├── yandex_db50264587e1b3cd.html // Yandex verification page.
├── menus/
│   ├── menu_en.html      // The interactive food and beverage menu page (English).
│   ├── menu_ru.html      // Russian menu.
│   ├── menu_de.html      // German menu.
│   ├── menu_tr.html      // Turkish menu.
│   ├── menu_fr.html      // French menu.
│   ├── menu_es.html      // Spanish menu.
│   ├── menu_it.html      // Italian menu.
│   ├── menu_ka.html      // Georgian menu.
│   ├── menu_zh.html      // Chinese menu.
│   └── menu_ar.html      // Arabic menu.
├── CNAME                 // GitHub Pages file for custom domain setup (chaduna.com).
├── robots.txt            // Instructions for web crawlers.
├── sitemap.xml           // XML sitemap listing indexed URLs with hreflang tags.
├── llms.txt              // AI crawler-facing summary file.
├── llms-full.txt         // Extended AI crawler-facing context file.
├── scripts/
│   ├── build_previews.sh // Responsive WebP assets.
│   ├── check_site.py     // Offline checks and metadata update command.
│   ├── structured_data.py // Static JSON-LD from the visible site content.
│   ├── test_navigation.cjs // Optional offline browser tests.
│   └── test_structured_data.py // Menu and FAQ regression tests.
├── favicon.svg           // SVG favicon.
├── favicon.png           // PNG favicon.
├── favicon.ico           // ICO favicon.
├── .gitignore            // List of files and folders to ignore (e.g., .DS_Store).
└── assets/
    ├── css/
    │   ├── style.css     // Main shared site styling.
    │   ├── not-found.css // Error page layout.
    │   └── burger-menu.css // Burger sidebar styling.
    ├── js/
    │   ├── burger-menu.js // Burger menu open/close and current-page highlighting.
    │   ├── menu.js       // Enhanced tabs, language picker and dish photo links.
    │   ├── gallery.js    // Nearby thumbnails and links back to the selected menu.
    │   ├── not-found.js  // Error page language switch.
    │   ├── lightbox.js   // Shared photo viewer, translated controls and browser history.
    │   └── form-submitted.js // Add-to-calendar on the booking thank-you page.
    ├── fonts/
    │   └── playfair-display/ // Playfair Display files + satoshi.woff2.
    └── img/
        ├── logos/        // Site logos (WebP with @1x and @2x variants).
        ├── icons/        // Phosphor Regular source sprite and license.
        ├── background/   // Background images.
        ├── previews/     // Responsive copies for the gallery and Winyl Sessions.
        └── food/         // Food photography for the gallery (WebP, organized by category).
```

-----

## ✨ Key Features

  * **Multi-Page Layout:** Includes a main entry page, a dedicated menu system, a coworking hub page, and a food gallery.
  * **Landing Page:** Clean, minimalist homepage (`index.html`) with navigation links, social media icons, address, and opening hours. Uses inline critical CSS and deferred loading of the full stylesheet (other pages load `style.css` normally).
  * **Coworking Hub:** The English and Russian hub pages list half-day, full-day, weekly and monthly passes, included non-alcoholic drinks and the café discount.
  * **Interactive Food Gallery:** A visual showcase (`gallery.html`) of menu offerings with an advanced lightbox viewer featuring:
    - Keyboard navigation (Arrow keys, Escape)
    - Touch swipe support for mobile devices
    - Image zoom functionality
    - Previous/Next navigation buttons
    - Dish captions and direct links from the menu
    - Organized by category (Breakfast, Bruschetta, Chaduna Special, Dessert)
  * **Multi-Language Menu System:** Interactive menu pages supporting 10 languages (en, ru, de, tr, fr, es, it, ka, zh, ar) with:
    - Sticky Food and Beverages tabs with arrow key navigation
    - A language picker with native names that preserves the selected tab
    - On-demand photos with captions from the menu, including both quesadilla variants
    - Full menu item translations with descriptions
    - Consistent navigation across all language versions
  * **Static structured data** is embedded in the HTML and readable without JavaScript.
    - `Restaurant` for the café and a `Product` with the per-person price and booking link for the tasting
    - Separate `LocalBusiness` schema for the coworking hub
    - Enhanced location keywords, wine-related properties, menu item translations, and pricing offers
    - FAQ schema on the breakfast, laptop-friendly cafe and wine tasting pages
    - Menu prices from the visible categories, individual items and beverage variants
  * **AI Assistant Optimization:** Chatbot-friendly structured data with FAQ schema, trending features, timing, and location information optimized for AI assistants and search engines.
  * **Performance Optimizations:**
    - WebP image format for all food photography and logos
    - Responsive images with @1x and @2x variants for retina displays
    - Custom Playfair Display font (WOFF2 format) for typography
    - Homepage (`index.html`) only: inlined critical CSS and deferred full `style.css` load
    - Other pages: standard blocking `style.css` link
    - Responsive WebP previews with deferred loading for offscreen rows
  * **Analytics:** Privacy-friendly analytics using Umami (self-hosted) for tracking page views and user interactions.
  * **Sitemap & Crawler Support:** Includes `robots.txt`, `sitemap.xml`, `llms.txt`, and `llms-full.txt`. Sitemap uses hreflang/x-default for bilingual EN/RU page pairs and localized menu pages.
  * **Custom Domain:** Configured for the domain `chaduna.com` using the **`CNAME`** file.
  * **Responsive Design:** Fully responsive layout optimized for mobile, tablet, and desktop devices with touch-friendly interactions.

-----

## Photo previews

The site serves static files. Run `sh scripts/build_previews.sh` from the repository
root after changing a thumbnail or Winyl artwork. This requires `cwebp` (libwebp).
It writes only to `assets/img/previews/`. Keep the hand-cropped `*-thumb.webp`
files and the full-size photos in `assets/img/food/`. Publish the generated WebP
files alongside the HTML. No build step runs on GitHub Pages.

## Updating site content and checking it locally

Use Python 3.9 or later from the repository root. These commands use the standard
library and work offline.

- Edit the visible HTML, including all affected translations. Keep the English
  menu summary in `llms-full.txt` and facts in both `llms*.txt` files in sync.
  When changing shared CSS or JavaScript, bump the file's `?v=` value in all
  referencing pages to avoid mixing a new page with a cached asset.
  Shared contact details and opening hours live in `scripts/structured_data.py`.
  Give each menu row a unique `data-item` value shared by all translations.
  The language picker uses it to keep the same item in view. Use `data-track`
  on links for optional Umami events.
- Interface icons use [Phosphor Regular](https://github.com/phosphor-icons/core)
  ([MIT](assets/img/icons/PHOSPHOR-LICENSE.txt)). The browser renders inline SVG
  without fetching the sprite. Edit the paths in `assets/img/icons/chaduna-icons.svg`
  and run the update command to sync HTML and JavaScript templates. For a new
  instance, use `<path data-icon="house"/>` inside a decorative SVG with
  `viewBox="0 0 256 256"`, `fill="currentColor"`, explicit dimensions and
  `aria-hidden="true"`. Keep the accessible label on the link or button.
- Run `python3 scripts/check_site.py --update` to check the site and refresh
  marked JSON-LD blocks, gallery translations and dish links' `data-photo` attributes. Prices come from
  menu headings and individual rows, photos from full-size links in `gallery.html`,
  and FAQ entries from the expandable questions on each page. Keep each
  `item-description` inside its menu row. Gallery captions use the translated
  dish name and variant link text. The gallery title and three overview shots
  have separate translations in `assets/js/gallery.js`. If validation
  fails, fix the reported inconsistencies before retrying. Include the resulting
  HTML when publishing to GitHub Pages.
- Run `python3 scripts/check_site.py` for a read-only check. It reports outdated
  generated content, differences in business details, prices and guest reviews,
  broken links, images, language navigation, headings, the Winyl archive and
  sitemap errors. It does not query external review or booking services.
- Run `python3 -m unittest discover -s scripts` to test the generator against
  menu variants, missing data, translated tax notes and FAQ text containing HTML.

With Node.js, Playwright and its Chromium browser available, optionally run
`node --test scripts/test_navigation.cjs`. It uses local files and blocks
external requests. It checks delayed styles, keyboard focus, accessible names,
menu language and tab selection, scroll position, nested 404s and calendar
downloads when analytics fails.

Keep local URLs in `404.html` root-relative because the browser retains the
requested path. Its English links work without JavaScript. The language button
switches the page between English and Russian without changing the saved menu.
Keep the error page out of the sitemap.

For browser verification, serve the root with `python3 -m http.server --bind 127.0.0.1`.
Open the English menu, scroll down, choose Beverages and check that the first
drinks appear below the pinned tabs. In landscape, check that all ten languages
are reachable. Switch languages and reload. The drinks should stay selected.
Use Tab to check that the closed sidebar is skipped. Open it with Enter and
press Escape to return focus to the menu button.
Inspect the page source for JSON-LD with category prices,
individual drink options and FAQ entries matching the questions on the page.
Open `/gallery.html#chizhi-bizhi` in a new tab. The viewer should request that
photo before any grid previews. Check the caption, arrow keys, touch gestures
and zoom, then press Escape to return to the matching thumbnail. Check that
browser shortcuts such as Alt+Left still work while the viewer is open.
In a translated menu, verify that opening a dish requests only that photo.
Swipe to another dish, use Back to return to the same position and Forward to
reopen the last photo. Check both quesadilla links and their shared menu price.
Open `/menus/menu_ru.html?tab=beverage#cannelloni`, close the viewer and reload.
Food should remain selected. In an open gallery, change the URL fragment from
`#syrniki` to `#tomato-salad`. Focus should stay inside the viewer until Escape
returns it to the tomato salad thumbnail. With the viewer closed, focus a
thumbnail near the end, enter a different dish fragment and use Back. Focus
and scroll position should both return to the original thumbnail.
Open the gallery from the drinks tab and confirm both links return to that
language and tab. With JavaScript disabled, follow a dish link to its gallery
thumbnail and open the full image. Test the menu with JavaScript disabled
and with only `menu.js` blocked. Both lists should be readable, `#food` and
`#beverage` should scroll past the sticky header and the language picker should
open with Enter. With JavaScript enabled, verify Space and the arrow keys on
the tabs and open a direct `?tab=beverage` link.

## ⚙️ Deployment

This project is deployed using **GitHub Pages**.

1.  **Branch Model:** `main` is the production branch; `dev` is the active development branch.
2.  **Pages Configuration:** Deployment is configured to build from the **`main`** branch using the **`/ (root)`** directory.
3.  **Custom Domain:** The `CNAME` file configures the custom domain `chaduna.com` for GitHub Pages.
4.  **Static Files:** All HTML, CSS, JavaScript, and image files are served directly without any build process, ensuring fast deployment and easy updates.
