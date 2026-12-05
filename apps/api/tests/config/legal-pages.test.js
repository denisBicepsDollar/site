import {describe, it} from "node:test";
import assert from "node:assert/strict";
import {existsSync, readFileSync} from "node:fs";
import {dirname, join, resolve} from "node:path";
import {fileURLToPath} from "node:url";

const testDir = dirname(fileURLToPath(import.meta.url));
const root = resolve(testDir, "../../../..");
const webSrc = join(root, "apps/web/src");

const privacyPage = join(webSrc, "app/privacy/page.tsx");
const termsPage = join(webSrc, "app/terms/page.tsx");
const footerPath = join(webSrc, "widgets/footer/ui/footer.tsx");
const reviewOrderPath = join(webSrc, "features/checkout/ui/review-order.tsx");

describe("Legal pages and checkout agreement", () => {
  it("has /privacy and /terms pages", () => {
    assert.equal(existsSync(privacyPage), true);
    assert.equal(existsSync(termsPage), true);

    const privacy = readFileSync(privacyPage, "utf8");
    const terms = readFileSync(termsPage, "utf8");
    assert.match(privacy, /PrivacyPolicyContent/);
    assert.match(terms, /UserAgreementContent/);

    const privacyContent = readFileSync(
      join(webSrc, "pages-flat/legal/ui/privacy-policy-content.tsx"),
      "utf8",
    );
    const termsContent = readFileSync(
      join(webSrc, "pages-flat/legal/ui/user-agreement-content.tsx"),
      "utf8",
    );
    assert.match(privacyContent, /Политика конфиденциальности/);
    assert.match(privacyContent, /152-ФЗ/);
    assert.match(termsContent, /Пользовательское соглашение/);
    assert.match(termsContent, /публичной офертой/);
  });

  it("links both documents from the footer", () => {
    const footer = readFileSync(footerPath, "utf8");
    assert.match(footer, /href: "\/privacy"/);
    assert.match(footer, /href: "\/terms"/);
  });

  it("makes the checkout agreement text link to both documents without nesting links into the checkbox label", () => {
    const reviewOrder = readFileSync(reviewOrderPath, "utf8");
    assert.match(reviewOrder, /href="\/privacy"/);
    assert.match(reviewOrder, /href="\/terms"/);

    const block = reviewOrder.slice(reviewOrder.indexOf('id="agreeTerms"'));
    const labelEnd = block.indexOf("</Label>");
    assert.ok(labelEnd > -1, "checkbox label must exist");

    const privacyHref = block.indexOf('href="/privacy"');
    const termsHref = block.indexOf('href="/terms"');
    assert.ok(privacyHref > labelEnd, "privacy link must be outside the label");
    assert.ok(termsHref > labelEnd, "terms link must be outside the label");
  });
});
