import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Handlebars from "handlebars";
import QRCode from "qrcode";
import puppeteer, { type Browser } from "puppeteer";

export interface MtcRenderInput {
  mtcNo: string;
  issuedAt: string;             // formatted IST string
  producer: { name: string; bisLicense: string };
  plant: { code: string; name: string };
  customer: { name: string; po: string; challan: string };
  bundle: { no: string; grade: string; diameterMm: number | string; lengthM: number | string; weightKg: number | string };
  heat: { no: string };
  chemistry: { sampleNo: string; sampledAt: string; elements: Array<{ element: string; value: number | string }> };
  mech: {
    yieldMpa: number | string; utsMpa: number | string; utsYsRatio: number | string;
    elongationPct: number | string;
    bendResult: string; bendMandrel: string;
    rebendResult: string; rebendMandrel: string;
    massPerMKg: number | string; massVariationPct: number | string;
  };
  signatory: { empId: string; signedAt: string };
  verifyUrl: string;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const TEMPLATE_PATH = join(__dirname, "templates/mtc.hbs");

let _template: Handlebars.TemplateDelegate | null = null;
async function template(): Promise<Handlebars.TemplateDelegate> {
  if (!_template) {
    const src = await readFile(TEMPLATE_PATH, "utf-8");
    _template = Handlebars.compile(src);
  }
  return _template;
}

let _browser: Browser | null = null;
async function browser(): Promise<Browser> {
  if (!_browser) {
    _browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
  }
  return _browser;
}

export async function shutdownRenderer(): Promise<void> {
  if (_browser) {
    await _browser.close();
    _browser = null;
  }
}

export async function renderMtcPdf(input: MtcRenderInput): Promise<Buffer> {
  const qrDataUrl = await QRCode.toDataURL(input.verifyUrl, { margin: 1, width: 256 });
  const html = (await template())({ ...input, qrDataUrl });

  const b = await browser();
  const page = await b.newPage();
  try {
    await page.setContent(html, { waitUntil: "networkidle0" });
    return Buffer.from(await page.pdf({ format: "A4", printBackground: true }));
  } finally {
    await page.close();
  }
}

// PKCS#7 signing stub. Real signing lands in M5 with eMudhra cert.
// For now we wrap the PDF bytes through unchanged and tag the result.
// This keeps the API stable for the worker — it always calls signPdf().
export interface SignedPdf { bytes: Buffer; signatureMethod: "stub" | "pkcs7" }
export async function signPdfStub(pdf: Buffer): Promise<SignedPdf> {
  return { bytes: pdf, signatureMethod: "stub" };
}
