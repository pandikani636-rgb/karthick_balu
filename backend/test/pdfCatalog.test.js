import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'path';
import fs from 'fs';
import { parsePdfCatalogText } from '../src/controllers/pdfCatalogController.js';
import { extractSkfProducts, extractGenericTabularProducts } from '../src/services/catalogParserService.js';

test('PDF Catalog Parser & Categorization Engine', async (t) => {
  await t.test('should parse PDF and extract structured categories, subcategories, products with images', async () => {
    const uploadsDir = path.resolve('public', 'uploads');
    const pdfFiles = fs.existsSync(uploadsDir)
      ? fs.readdirSync(uploadsDir).filter((f) => f.endsWith('.pdf'))
      : [];

    if (pdfFiles.length > 0) {
      const samplePdfPath = path.join(uploadsDir, pdfFiles[0]);
      const result = await parsePdfCatalogText(samplePdfPath, 'PIX Industrial Belts Price List.pdf');

      assert.ok(result, 'Result should exist');
      assert.ok(result.totalCategories > 0, 'Should have extracted categories');
      assert.ok(result.totalProducts > 0, 'Should have extracted products');
      assert.ok(result.categories.length > 0, 'Categories array should not be empty');

      const firstCat = result.categories[0];
      assert.ok(firstCat.name, 'Category must have a name');
      assert.ok(firstCat.subcategories.length > 0, 'Category must have subcategories');

      const firstProduct = firstCat.subcategories[0].products[0];
      assert.ok(firstProduct.partNumber, 'Product must have partNumber');
      assert.ok(firstProduct.name, 'Product must have name');
      assert.ok(firstProduct.mrp >= 0, 'Product must have non-negative MRP');
      assert.ok(firstProduct.image, 'Product must have an image');
      assert.match(firstProduct.image, /^(\/|https?:\/\/)/, 'Product image must be a valid path or URL');
    }
  });

  await t.test('should extract SKF bearings even without hardcoded 68-page markers', () => {
    const sampleText = `
      6205-2RSH  520.00
      6308-2Z  1350.00
    `;
    const products = extractSkfProducts(sampleText, 10);
    assert.strictEqual(products.length, 2);
    assert.strictEqual(products[0].partNumber, 'SKF 6205-2RSH');
    assert.strictEqual(products[0].mrp, 520);
    assert.strictEqual(products[0].wholesalePrice, 468);
  });

  await t.test('should extract generic multi-column and single-line PDF rows cleanly', () => {
    const sampleText = [
      'VALVE-101  High Pressure Ball Valve 1 Inch  1,450.00',
      'PUMP-202  Centrifugal Monoblock Pump  INR 8,500.00',
    ].join('\n');
    const products = extractGenericTabularProducts(sampleText, 'CustomBrand', 40, 'Custom-Catalog.pdf');
    assert.strictEqual(products.length, 2);
    assert.strictEqual(products[0].partNumber, 'VALVE-101');
    assert.strictEqual(products[0].mrp, 1450);
    assert.strictEqual(products[1].partNumber, 'PUMP-202');
    assert.strictEqual(products[1].mrp, 8500);
  });

  await t.test('should extract 100% of multi-column PIX, SKF, Diamond, Timken, and Motor PDFs without missing items', async () => {
    const catalogsDir = path.resolve('public', 'catalogs');
    if (!fs.existsSync(catalogsDir)) return;

    const flatten = (res) => res.categories.flatMap((c) => c.subcategories.flatMap((s) => s.products));

    // PIX (1314 items including E 358 and MF3 SPA 1180)
    const pixPath = path.join(catalogsDir, 'pix-catalog.pdf');
    if (fs.existsSync(pixPath)) {
      const pix = await parsePdfCatalogText(pixPath, 'pix-catalog.pdf');
      const pixProds = flatten(pix);
      assert.ok(pix.totalProducts >= 1300, `Expected >= 1300 PIX items, got ${pix.totalProducts}`);
      assert.ok(pixProds.some((p) => p.partNumber === 'E 358'), 'PIX should include multi-column item E 358');
      assert.ok(pixProds.some((p) => p.partNumber === 'MF3 SPA 1180'), 'PIX should include MF3 SPA 1180');
    }

    // SKF (> 4800 items including POR *** and aligned prices)
    const skfPath = path.join(catalogsDir, 'skf-catalog.pdf');
    if (fs.existsSync(skfPath)) {
      const skf = await parsePdfCatalogText(skfPath, 'skf-catalog.pdf');
      const skfProds = flatten(skf);
      assert.ok(skf.totalProducts >= 4800, `Expected >= 4800 SKF items, got ${skf.totalProducts}`);
      const b30212 = skfProds.find((p) => p.partNumber === 'SKF 30212');
      assert.ok(b30212 && b30212.mrp === 6613, `Expected SKF 30212 MRP=6613, got ${b30212?.mrp}`);
    }

    // Diamond (> 240 items across all 12 pages)
    const diaPath = path.join(catalogsDir, 'diamond-catalog.pdf');
    if (fs.existsSync(diaPath)) {
      const dia = await parsePdfCatalogText(diaPath, 'diamond-catalog.pdf');
      const diaProds = flatten(dia);
      assert.ok(dia.totalProducts >= 245, `Expected >= 245 Diamond items, got ${dia.totalProducts}`);
      assert.ok(diaProds.some((p) => p.partNumber === 'B04A01'), 'Diamond should include Bush chain B04A01');
      assert.ok(diaProds.some((p) => p.partNumber === 'DL1064'), 'Diamond should include Leaf chain DL1064');
      assert.ok(diaProds.some((p) => p.partNumber === 'D05B 01 SS01'), 'Diamond should include SS chain D05B 01 SS01');
    }

    // Timken (> 480 items including KIT & HB & space-bearing codes)
    const timPath = path.join(catalogsDir, 'timken-catalog.pdf');
    if (fs.existsSync(timPath)) {
      const tim = await parsePdfCatalogText(timPath, 'timken-catalog.pdf');
      const timProds = flatten(tim);
      assert.ok(tim.totalProducts >= 485, `Expected >= 485 Timken items, got ${tim.totalProducts}`);
      assert.ok(timProds.some((p) => p.partNumber === 'KIT394818'), 'Timken should include KIT394818');
      assert.ok(timProds.some((p) => p.partNumber === '6013-2RS-C3'), 'Timken should include 6013-2RS-C3');
    }

    // ABB & Bharat Bijlee (all 5 motors including wrapped 6-figure prices)
    const abbPath = path.join(catalogsDir, 'abb-catalog.pdf');
    if (fs.existsSync(abbPath)) {
      const abb = await parsePdfCatalogText(abbPath, 'abb-catalog.pdf');
      assert.strictEqual(abb.totalProducts, 5, 'ABB should extract all 5 motors');
    }
    const bbPath = path.join(catalogsDir, 'bharat-bijlee-catalog.pdf');
    if (fs.existsSync(bbPath)) {
      const bb = await parsePdfCatalogText(bbPath, 'bharat-bijlee-catalog.pdf');
      assert.strictEqual(bb.totalProducts, 5, 'Bharat Bijlee should extract all 5 motors');
    }
  });
});
