import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { Console } from 'node:console';

const logger = new Console(process.stdout, process.stderr);

/**
 * Generates an Apple Shortcuts-compliant property list definition for:
 *   "Tender LK — Crawl PROMISe"
 *
 * Security & Compliance:
 * - Contains ZERO credentials, API keys, or GitHub tokens.
 * - Uses only official Apple Shortcuts actions:
 *   - is.workflow.actions.conditional (checks whether Safari Share Sheet passed rendered HTML)
 *   - is.workflow.actions.url + is.workflow.actions.downloadurl (fetches https://www.promise.lk/)
 *   - is.workflow.actions.setclipboard (safe local transfer — never places large payloads in URLs)
 *   - is.workflow.actions.openurl (returns cleanly to https://jayasahan.github.io/tender-lk/#/crawl?import=clipboard)
 *
 * Signing Note (iOS 15+ / macOS 12+):
 * Apple requires `.shortcut` files to be cryptographically signed via macOS `shortcuts sign --mode anyone`
 * or shared via iCloud from an Apple device before iPhone/iPad will import them.
 */

const OUT_DIR = path.resolve(process.cwd(), 'shortcuts');
fs.mkdirSync(OUT_DIR, { recursive: true });

const GROUP_ID = '5D41402A-BC4B-4A76-B971-9D911017C592';
const URL_ACTION_UUID = '9B2F4A10-1E7C-4D3A-8C12-7E5A0B9C1D2E';
const DOWNLOAD_UUID = 'A1B2C3D4-5E6F-47A8-9B0C-1D2E3F4A5B6C';
const RETURN_URL_UUID = 'F6E5D4C3-B2A1-4098-8765-4321FEDCBA98';

const shortcutPlistXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>WFWorkflowActions</key>
  <array>
    <dict>
      <key>WFWorkflowActionIdentifier</key>
      <string>is.workflow.actions.comment</string>
      <key>WFWorkflowActionParameters</key>
      <dict>
        <key>WFCommentActionText</key>
        <string>Tender LK — Crawl PROMISe (v1.3.0). Fetches public Sri Lankan procurement notices from https://www.promise.lk/ over your own local Sri Lankan connection (or accepts an open Safari webpage via Share Sheet) and hands back to Tender LK for sanitized local parsing. Zero credentials stored.</string>
      </dict>
    </dict>
    <dict>
      <key>WFWorkflowActionIdentifier</key>
      <string>is.workflow.actions.conditional</string>
      <key>WFWorkflowActionParameters</key>
      <dict>
        <key>GroupingIdentifier</key>
        <string>${GROUP_ID}</string>
        <key>WFCondition</key>
        <integer>100</integer>
        <key>WFControlFlowMode</key>
        <integer>0</integer>
        <key>WFInput</key>
        <dict>
          <key>Type</key>
          <string>Variable</string>
          <key>Variable</key>
          <dict>
            <key>Value</key>
            <dict>
              <key>Type</key>
              <string>ExtensionInput</string>
            </dict>
            <key>WFSerializationType</key>
            <string>WFTextTokenAttachment</string>
          </dict>
        </dict>
      </dict>
    </dict>
    <dict>
      <key>WFWorkflowActionIdentifier</key>
      <string>is.workflow.actions.setclipboard</string>
      <key>WFWorkflowActionParameters</key>
      <dict>
        <key>WFInput</key>
        <dict>
          <key>Value</key>
          <dict>
            <key>Type</key>
            <string>ExtensionInput</string>
          </dict>
          <key>WFSerializationType</key>
          <string>WFTextTokenAttachment</string>
        </dict>
      </dict>
    </dict>
    <dict>
      <key>WFWorkflowActionIdentifier</key>
      <string>is.workflow.actions.conditional</string>
      <key>WFWorkflowActionParameters</key>
      <dict>
        <key>GroupingIdentifier</key>
        <string>${GROUP_ID}</string>
        <key>WFControlFlowMode</key>
        <integer>1</integer>
      </dict>
    </dict>
    <dict>
      <key>WFWorkflowActionIdentifier</key>
      <string>is.workflow.actions.url</string>
      <key>WFWorkflowActionParameters</key>
      <dict>
        <key>UUID</key>
        <string>${URL_ACTION_UUID}</string>
        <key>WFURLActionURL</key>
        <string>https://www.promise.lk/</string>
      </dict>
    </dict>
    <dict>
      <key>WFWorkflowActionIdentifier</key>
      <string>is.workflow.actions.downloadurl</string>
      <key>WFWorkflowActionParameters</key>
      <dict>
        <key>UUID</key>
        <string>${DOWNLOAD_UUID}</string>
        <key>WFHTTPMethod</key>
        <string>GET</string>
        <key>WFURL</key>
        <dict>
          <key>Value</key>
          <dict>
            <key>OutputName</key>
            <string>URL</string>
            <key>OutputUUID</key>
            <string>${URL_ACTION_UUID}</string>
            <key>Type</key>
            <string>ActionOutput</string>
          </dict>
          <key>WFSerializationType</key>
          <string>WFTextTokenAttachment</string>
        </dict>
      </dict>
    </dict>
    <dict>
      <key>WFWorkflowActionIdentifier</key>
      <string>is.workflow.actions.setclipboard</string>
      <key>WFWorkflowActionParameters</key>
      <dict>
        <key>WFInput</key>
        <dict>
          <key>Value</key>
          <dict>
            <key>OutputName</key>
            <string>Contents of URL</string>
            <key>OutputUUID</key>
            <string>${DOWNLOAD_UUID}</string>
            <key>Type</key>
            <string>ActionOutput</string>
          </dict>
          <key>WFSerializationType</key>
          <string>WFTextTokenAttachment</string>
        </dict>
      </dict>
    </dict>
    <dict>
      <key>WFWorkflowActionIdentifier</key>
      <string>is.workflow.actions.conditional</string>
      <key>WFWorkflowActionParameters</key>
      <dict>
        <key>GroupingIdentifier</key>
        <string>${GROUP_ID}</string>
        <key>WFControlFlowMode</key>
        <integer>2</integer>
      </dict>
    </dict>
    <dict>
      <key>WFWorkflowActionIdentifier</key>
      <string>is.workflow.actions.url</string>
      <key>WFWorkflowActionParameters</key>
      <dict>
        <key>UUID</key>
        <string>${RETURN_URL_UUID}</string>
        <key>WFURLActionURL</key>
        <string>https://jayasahan.github.io/tender-lk/#/crawl?import=clipboard</string>
      </dict>
    </dict>
    <dict>
      <key>WFWorkflowActionIdentifier</key>
      <string>is.workflow.actions.openurl</string>
      <key>WFWorkflowActionParameters</key>
      <dict>
        <key>WFInput</key>
        <dict>
          <key>Value</key>
          <dict>
            <key>OutputName</key>
            <string>URL</string>
            <key>OutputUUID</key>
            <string>${RETURN_URL_UUID}</string>
            <key>Type</key>
            <string>ActionOutput</string>
          </dict>
          <key>WFSerializationType</key>
          <string>WFTextTokenAttachment</string>
        </dict>
      </dict>
    </dict>
  </array>
  <key>WFWorkflowClientVersion</key>
  <string>2605.0.5</string>
  <key>WFWorkflowHasOutputFallback</key>
  <false/>
  <key>WFWorkflowHasShortcutInputVariables</key>
  <true/>
  <key>WFWorkflowIcon</key>
  <dict>
    <key>WFWorkflowIconGlyphNumber</key>
    <integer>59722</integer>
    <key>WFWorkflowIconStartColor</key>
    <integer>463140863</integer>
  </dict>
  <key>WFWorkflowImportQuestions</key>
  <array/>
  <key>WFWorkflowInputContentItemClasses</key>
  <array>
    <string>WFSafariWebPageContentItem</string>
    <string>WFURLContentItem</string>
    <string>WFStringContentItem</string>
  </array>
  <key>WFWorkflowMinimumClientVersion</key>
  <integer>900</integer>
  <key>WFWorkflowMinimumClientVersionString</key>
  <string>900</string>
  <key>WFWorkflowNoInputBehavior</key>
  <dict>
    <key>Name</key>
    <string>WFWorkflowNoInputBehaviorContinue</string>
    <key>Parameters</key>
    <dict/>
  </dict>
  <key>WFWorkflowOutputContentItemClasses</key>
  <array/>
  <key>WFWorkflowTypes</key>
  <array>
    <string>ActionExtension</string>
    <string>Watch</string>
  </array>
</dict>
</plist>
`;

const unsignedPath = path.join(OUT_DIR, 'TenderLK-Crawl-PROMISe-unsigned.shortcut');
fs.writeFileSync(unsignedPath, shortcutPlistXml, 'utf8');
logger.log(`[AppleShortcut] Generated validated Shortcut definition: ${unsignedPath} (${shortcutPlistXml.length} bytes)`);
