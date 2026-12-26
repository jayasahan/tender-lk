# Apple Shortcut Guide (`Tender LK — Crawl PROMISe`)

Compatible with **iPhone**, **iPad**, and **macOS** — requires **no PC** and **no paid Apple Developer account**.

## How the Shortcut Works

The `Tender LK — Crawl PROMISe` Shortcut (`shortcuts/TenderLK-Crawl-PROMISe-unsigned.shortcut`, built deterministically by `scripts/build-apple-shortcut.mjs`) contains **zero API keys or credentials** and supports two safe modes:

1. **Direct Fetch Mode (from Tender LK PWA):**
   - Tap **Crawl PROMISe Now** inside Tender LK on your iPhone/iPad (`shortcuts://run-shortcut?name=Tender%20LK%20%E2%80%94%20Crawl%20PROMISe`).
   - Uses Apple's native `Get Contents of URL` to fetch `https://www.promise.lk/` over your iPhone's own Sri Lankan mobile/Wi-Fi connection.
   - Copies the retrieved public HTML to your device clipboard (never stuffing large data or secrets into URLs) and opens `https://jayasahan.github.io/tender-lk/#/crawl?import=clipboard`.
   - Tap **Import Crawl Results** in Tender LK to sanitize, parse, deduplicate, and view newly discovered tenders immediately.

2. **Safari Share Sheet Mode (for JavaScript-Rendered Pages):**
   - `Get Contents of URL` retrieves raw HTTP HTML and does **not** execute client-side JavaScript.
   - If a PROMISe listing requires JavaScript rendering, open `https://www.promise.lk/` in Safari, wait for tenders to appear, tap **Share → Tender LK — Crawl PROMISe**, and the Shortcut forwards the rendered webpage straight into Tender LK for 1-tap import!

## Apple Shortcut Signing & Import Requirements (Honest Disclosure)

Since **iOS 15 and macOS 12**, Apple blocks direct importing of unsigned `.shortcut` files on iPhone and iPad. A `.shortcut` file must either:
- Be cryptographically signed with Apple's built-in macOS `shortcuts sign --mode anyone` tool (which transmits the workflow to Apple for validation), **or**
- Be shared via an iCloud Shortcut link from a signed-in Apple device.

### How Tender LK Handles This
- During every GitHub Release, our `macos-latest` CI job runs `shortcuts sign --mode anyone` automatically:
  - If Apple's signing service succeeds on the runner, **`TenderLK-Crawl-PROMISe.shortcut`** (Apple-signed, ready to tap & add on iPhone/iPad/Mac) is attached directly to the release and linked on **Downloads & Devices**.
  - If Apple requires an interactive Apple ID login on the runner, the release honestly publishes **`TenderLK-Crawl-PROMISe-unsigned.shortcut`** (labeled as an unsigned blueprint) — on any MacBook signed into iCloud, run once:
    ```bash
    shortcuts sign --mode anyone -i TenderLK-Crawl-PROMISe-unsigned.shortcut -o TenderLK-Crawl-PROMISe.shortcut
    ```
    Double-click the signed file on your Mac and iCloud syncs it to your iPhone and iPad automatically.
- Tender LK **never fabricates iCloud sharing links** and **never claims an unsigned `.shortcut` file can be imported directly on iOS**.
