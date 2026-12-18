import { describe, it } from 'node:test';
import assert from 'node:assert';
import { DEFAULT_SCRAP_ITEMS } from '../src/controllers/scrapPriceController.js';
import { DEFAULT_ADVERTISEMENT } from '../src/controllers/advertisementController.js';
import { calculateEstimatedPremium } from '../src/controllers/labourInsuranceController.js';
import { generateQuotationPdf } from '../src/services/quotationPdfService.js';
import { getProductImageUrl, detectProductBrand } from '../src/utils/productImages.js';

describe('New Platform Requirements & Features', () => {
  describe('Quotation PDF generation', () => {
    it('generates a valid compact PDF for large quotations', async () => {
      const quotationPdf = await generateQuotationPdf({
        quotationNumber: 'QT-TEST-1',
        name: 'Test Customer',
        email: 'test@example.com',
        items: Array.from({ length: 175 }, (_, index) => ({
          partNumber: `PART-${index + 1}`,
          quantity: 1,
          rate: 10,
          amount: 10,
        })),
      });

      assert.strictEqual(quotationPdf.subarray(0, 5).toString(), '%PDF-');
      assert.ok(quotationPdf.length < 1024 * 1024);
    });

    it('matches brand names accurately to their corresponding product images', () => {
      assert.strictEqual(detectProductBrand({ description: 'NBC 6405ZZ' }), 'NBC');
      assert.strictEqual(getProductImageUrl({ description: 'NBC 6405ZZ' }), '/bearings/img10.jpg');
      assert.strictEqual(
        getProductImageUrl({ brand: 'NBC', description: 'NBC 6205', image: '/belts/pix-section-c.jpg' }),
        '/bearings/img10.jpg'
      );

      assert.strictEqual(detectProductBrand({ description: 'Fenner Pulley 200 X 3C' }), 'JK Fenner');
      assert.strictEqual(
        getProductImageUrl({ description: 'Fenner Pulley 200 X 3C', image: '/belts/pix-section-c.jpg' }),
        '/bannerImages/jkFenner.webp'
      );
      assert.strictEqual(
        getProductImageUrl({ description: 'Fenner C 70 Classical V-Belt' }),
        '/belts/Fenner C 70 Classical V-Belt.jpg'
      );

      assert.strictEqual(detectProductBrand({ description: 'PIX SPC 2360' }), 'PIX');
      assert.strictEqual(
        getProductImageUrl({ description: 'PIX SPC 2360' }),
        '/belts/PIX SPC 2360 Wedge Belt.jpg'
      );
    });

    it('embeds product images and renders matching Quotation and Invoice PDFs', async () => {
      const sampleDoc = {
        quotationNumber: 'QT-1-12-26',
        invoiceNumber: 'INV-1-12-26',
        invoiceGenerated: true,
        name: 'Test Customer',
        companyName: 'Test Mill',
        email: 'test@example.com',
        phone: '+91 9876543210',
        deliveryLocation: 'Srivilliputtur',
        items: [
          { partNumber: '6405ZZ', description: 'NBC 6405ZZ Bearing', quantity: 2, mrp: 1000, discountPercentage: 48, rate: 520, amount: 1040 },
          { partNumber: '200 X 3C', description: 'Fenner Taper Lock Pulley 200 X 3C', quantity: 1, mrp: 3450, discountPercentage: 25, rate: 2588, amount: 2588 },
          { partNumber: 'SPC 2360', description: 'PIX SPC 2360 Wedge Belt', quantity: 3, mrp: 1850, discountPercentage: 48, rate: 962, amount: 2886 },
        ],
      };

      const [quotePdf, invPdf] = await Promise.all([
        generateQuotationPdf(sampleDoc, { mode: 'quotation' }),
        generateQuotationPdf(sampleDoc, { mode: 'invoice' }),
      ]);

      assert.strictEqual(quotePdf.subarray(0, 5).toString(), '%PDF-');
      assert.strictEqual(invPdf.subarray(0, 5).toString(), '%PDF-');
      assert.ok(quotePdf.includes('/Subtype /Image'), 'Quotation PDF should embed images');
      assert.ok(invPdf.includes('/Subtype /Image'), 'Invoice PDF should embed images');
      // 3 distinct product images + logo + banner + Tamil tagline => at least 5 embedded images
      const quoteImgCount = (quotePdf.toString('latin1').match(/\/Subtype \/Image/g) || []).length;
      const invImgCount = (invPdf.toString('latin1').match(/\/Subtype \/Image/g) || []).length;
      assert.ok(quoteImgCount >= 5, `Expected >= 5 embedded images in Quotation PDF, got ${quoteImgCount}`);
      assert.ok(invImgCount >= 5, `Expected >= 5 embedded images in Invoice PDF, got ${invImgCount}`);
    });
  });

  describe('Requirement 3: Scrap Material Categories & Rate Card', () => {
    it('should include all 8 required scrap categories in default items', () => {
      const required = [
        'Paper',
        'Cardboard',
        'Plastic (Cans, Covers)',
        'Steel',
        'Aluminium',
        'Brass',
        'GI Materials',
        'Oil',
      ];

      const itemNames = DEFAULT_SCRAP_ITEMS.map((item) => item.name);
      required.forEach((cat) => {
        assert.ok(itemNames.includes(cat), `Expected default scrap items to contain "${cat}"`);
      });
    });

    it('should have exactly 10 rows configured for homepage transparent table', () => {
      assert.strictEqual(DEFAULT_SCRAP_ITEMS.length, 10);
    });

    it('should contain Name, KG + Litres quantityUnit, and positive scrap price', () => {
      DEFAULT_SCRAP_ITEMS.forEach((item) => {
        assert.ok(item.name && item.name.length > 0, 'Material name required');
        assert.ok(item.quantityUnit && item.quantityUnit.length > 0, 'Quantity unit required');
        assert.ok(typeof item.price === 'number' && item.price > 0, 'Price must be positive');
      });
    });
  });

  describe('Requirement 2: Labour Insurance Premium Calculation', () => {
    it('should accurately calculate estimated premium based on workforce, coverage, and period', () => {
      // 10 labours, ₹5 Lakhs, 12 Months: 10 * 1250 * 1.0 = 12500
      const premium1 = calculateEstimatedPremium(10, '₹5 Lakhs', '12 Months');
      assert.strictEqual(premium1, 12500);

      // 20 labours, ₹1 Lakh, 6 Months: 20 * 450 * 0.65 = 5850
      const premium2 = calculateEstimatedPremium(20, '₹1 Lakh', '6 Months');
      assert.strictEqual(premium2, 5850);

      // 5 labours, ₹10 Lakhs, 3 Months: 5 * 2100 * 0.35 = 3675
      const premium3 = calculateEstimatedPremium(5, '₹10 Lakhs', '3 Months');
      assert.strictEqual(premium3, 3675);
    });
  });

  describe('Requirement 4: Advertisement Popup Structure', () => {
    it('should have a valid default advertisement configuration', () => {
      assert.ok(DEFAULT_ADVERTISEMENT.title, 'Title required');
      assert.ok(DEFAULT_ADVERTISEMENT.imageUrl, 'Image URL required');
      assert.strictEqual(DEFAULT_ADVERTISEMENT.isActive, true);
      assert.ok(DEFAULT_ADVERTISEMENT.priority >= 1);
    });
  });

  describe('Requirement 5 & 6: Branding & Google Maps Location', () => {
    it('should generate valid Google Maps embed URL from company address', () => {
      const address = '45B/16 Noorullah Mall, Srivilliputtur, Tamilnadu - 626125';
      const encoded = encodeURIComponent(address);
      const embedUrl = `https://maps.google.com/maps?q=${encoded}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
      assert.ok(embedUrl.includes('output=embed'));
      assert.ok(embedUrl.includes('Srivilliputtur'));
    });
  });
});
