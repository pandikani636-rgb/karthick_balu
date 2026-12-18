import http from 'node:http';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { ensureMongoRunning } from '../src/config/mongoLauncher.js';
import { GearBusinessPage } from '../src/models/GearBusinessPage.js';
import { UserImageUpload } from '../src/models/UserImageUpload.js';

describe('Backend API Endpoints', () => {
  let server;

  before(async () => {
    const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/biz_zolution';
    await ensureMongoRunning(uri);
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(uri);
    }
    server = http.createServer(app);
    server.keepAliveTimeout = 65000;
    server.headersTimeout = 66000;
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
  });

  it('GET /api/v1/health should return status healthy', async () => {
    const res = await request(server).get('/api/v1/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'healthy');
  });

  it('GET /api/v1/categories should return category list', async () => {
    const res = await request(server).get('/api/v1/categories');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
  });

  it('stores Santhi Gears and Vignesh Gears page content separately', async () => {
    const businessKeys = ['santhi-gears', 'vignesh-gears'];
    const previousPages = await GearBusinessPage.find({ businessKey: { $in: businessKeys } }).lean();
    const adminLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'BalumuniAndAssociates@gmail.com', password: 'balumuni$987654' });
    assert.strictEqual(adminLogin.status, 200);

    try {
      const santhiUpdate = await request(server)
        .put('/api/v1/business-pages/santhi-gears')
        .set('Authorization', `Bearer ${adminLogin.body.token}`)
        .send({
          heroTitle: 'Santhi isolated title',
          heroSubtitle: 'Santhi isolated description',
          products: [{ name: 'Santhi isolated product', partNumber: 'SAN-01' }],
        });
      const vigneshUpdate = await request(server)
        .put('/api/v1/business-pages/vignesh-gears')
        .set('Authorization', `Bearer ${adminLogin.body.token}`)
        .send({
          heroTitle: 'Vignesh isolated title',
          heroSubtitle: 'Vignesh isolated description',
          products: [{ name: 'Vignesh isolated product', partNumber: 'VIG-01' }],
        });

      assert.strictEqual(santhiUpdate.status, 200);
      assert.strictEqual(vigneshUpdate.status, 200);

      const [santhiPage, vigneshPage] = await Promise.all([
        request(server).get('/api/v1/business-pages/santhi-gears'),
        request(server).get('/api/v1/business-pages/vignesh-gears'),
      ]);
      assert.strictEqual(santhiPage.body.data.heroTitle, 'Santhi isolated title');
      assert.strictEqual(santhiPage.body.data.products[0].name, 'Santhi isolated product');
      assert.strictEqual(vigneshPage.body.data.heroTitle, 'Vignesh isolated title');
      assert.strictEqual(vigneshPage.body.data.products[0].name, 'Vignesh isolated product');
    } finally {
      await GearBusinessPage.deleteMany({ businessKey: { $in: businessKeys } });
      if (previousPages.length) await GearBusinessPage.insertMany(previousPages);
    }
  });

  it('publishes only Admin-approved gear photos on their matching public page', async () => {
    const testPrefix = `gear_upload_${Date.now()}`;
    const adminLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'BalumuniAndAssociates@gmail.com', password: 'balumuni$987654' });
    assert.strictEqual(adminLogin.status, 200);

    const testUploads = await UserImageUpload.create([
      {
        businessKey: 'santhi-gears',
        brand: 'Shanthi Gears',
        quantity: 3,
        partNumber: 'SAN-TEST-01',
        customerName: `${testPrefix}_santhi`,
        imageUrl: `https://example.com/${testPrefix}_santhi.jpg`,
        isPublic: true,
      },
      {
        businessKey: 'vignesh-gears',
        brand: 'Vignesh Gears',
        quantity: 5,
        partNumber: 'VIG-TEST-01',
        customerName: `${testPrefix}_vignesh`,
        imageUrl: `https://example.com/${testPrefix}_vignesh.jpg`,
      },
    ]);

    try {
      const [santhiUploads, vigneshUploads] = await Promise.all([
        request(server)
          .get('/api/v1/user-uploads/admin')
          .set('Authorization', `Bearer ${adminLogin.body.token}`)
          .query({ businessKey: 'santhi-gears', limit: 500 }),
        request(server)
          .get('/api/v1/user-uploads/admin')
          .set('Authorization', `Bearer ${adminLogin.body.token}`)
          .query({ businessKey: 'vignesh-gears', limit: 500 }),
      ]);

      assert.strictEqual(santhiUploads.status, 200);
      assert.strictEqual(vigneshUploads.status, 200);
      assert.ok(santhiUploads.body.data.some((upload) => upload.customerName === `${testPrefix}_santhi`));
      assert.ok(vigneshUploads.body.data.some((upload) => upload.customerName === `${testPrefix}_vignesh`));
      assert.ok(santhiUploads.body.data.every((upload) => upload.businessKey === 'santhi-gears'));
      assert.ok(vigneshUploads.body.data.every((upload) => upload.businessKey === 'vignesh-gears'));

      const unpublishedVignesh = await request(server).get('/api/v1/user-uploads/public/vignesh-gears');
      assert.strictEqual(unpublishedVignesh.status, 200);
      assert.ok(!unpublishedVignesh.body.data.some((image) => image.imageUrl.includes(`${testPrefix}_vignesh`)));

      const approveImage = await request(server)
        .patch(`/api/v1/user-uploads/admin/${testUploads[1]._id}`)
        .set('Authorization', `Bearer ${adminLogin.body.token}`)
        .send({ isPublic: true });
      assert.strictEqual(approveImage.status, 200);

      const [santhiPublicImages, vigneshPublicImages] = await Promise.all([
        request(server).get('/api/v1/user-uploads/public/santhi-gears'),
        request(server).get('/api/v1/user-uploads/public/vignesh-gears'),
      ]);
      assert.ok(santhiPublicImages.body.data.some((image) => image.imageUrl.includes(`${testPrefix}_santhi`)));
      assert.ok(vigneshPublicImages.body.data.some((image) => image.imageUrl.includes(`${testPrefix}_vignesh`)));
      assert.ok(vigneshPublicImages.body.data.every((image) => !('customerName' in image)));
    } finally {
      await UserImageUpload.deleteMany({ _id: { $in: testUploads.map((upload) => upload._id) } });
    }
  });

  it('accepts user submissions on Santhi Gears & Vignesh Gears without image and supports Admin approval', async () => {
    const adminLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'BalumuniAndAssociates@gmail.com', password: 'balumuni$987654' });
    assert.strictEqual(adminLogin.status, 200);
    const createdIds = [];

    try {
      const santhiSubmit = await request(server)
        .post('/api/v1/user-uploads/user-image')
        .send({
          businessKey: 'santhi-gears',
          brand: 'Shanthi Gears',
          quantity: 4,
          partNumber: 'SAN-HELICAL-88',
          contactPerson: 'Senthil Test',
          contactNumber: '9876543210',
          notes: 'Need helical gearbox price',
        });

      assert.strictEqual(santhiSubmit.status, 201);
      assert.strictEqual(santhiSubmit.body.success, true);
      assert.strictEqual(santhiSubmit.body.data.businessKey, 'santhi-gears');
      assert.strictEqual(santhiSubmit.body.data.status, 'pending');
      createdIds.push(santhiSubmit.body.data._id);

      const adminList = await request(server)
        .get('/api/v1/user-uploads/admin')
        .set('Authorization', `Bearer ${adminLogin.body.token}`)
        .query({ businessKey: 'santhi-gears', includeAllEnquiries: 'true', limit: 100 });
      assert.strictEqual(adminList.status, 200);
      assert.ok(adminList.body.data.some((entry) => entry._id === santhiSubmit.body.data._id));

      const approveRes = await request(server)
        .patch(`/api/v1/user-uploads/admin/${santhiSubmit.body.data._id}`)
        .set('Authorization', `Bearer ${adminLogin.body.token}`)
        .send({ status: 'approved', quotedAmount: 4200, adminNotes: 'Ready in stock' });
      assert.strictEqual(approveRes.status, 200);
      assert.strictEqual(approveRes.body.data.status, 'approved');
      assert.strictEqual(approveRes.body.data.quotedAmount, 4200);
    } finally {
      if (createdIds.length) {
        await UserImageUpload.deleteMany({ _id: { $in: createdIds } });
      }
    }
  });

  it('supports Daily, Weekly, Monthly, Annual, and Total dynamic reports', async () => {
    const adminLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'BalumuniAndAssociates@gmail.com', password: 'balumuni$987654' });
    assert.strictEqual(adminLogin.status, 200);

    for (const period of ['daily', 'weekly', 'monthly', 'annually', 'total']) {
      const res = await request(server)
        .post('/api/v1/stats/dynamic-report')
        .set('Authorization', `Bearer ${adminLogin.body.token}`)
        .send({
          reportType: 'comprehensive',
          modules: ['orders', 'payments', 'quotations', 'customers', 'uploads'],
          dateRange: period,
          format: 'json',
        });
      assert.strictEqual(res.status, 200, `Expected 200 for ${period} report`);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.dateRange, period);
      assert.ok(res.body.data.periodLabel, `Expected periodLabel for ${period}`);
    }
  });

  it('allows Admin to edit and delete a quotation', async () => {
    const adminLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'BalumuniAndAssociates@gmail.com', password: 'balumuni$987654' });
    assert.strictEqual(adminLogin.status, 200);

    const created = await request(server)
      .post('/api/v1/enquiries/admin-create')
      .set('Authorization', `Bearer ${adminLogin.body.token}`)
      .send({
        name: 'Edit Delete Test Client',
        phone: '9999988888',
        email: 'edit-delete-test@example.com',
        items: [{ partNumber: '6205', name: 'NBC 6205', quantity: 2, mrp: 500, discountPercentage: 48, rate: 260, amount: 520 }],
      });
    assert.strictEqual(created.status, 201);
    const id = created.body.data._id;

    const updated = await request(server)
      .put(`/api/v1/enquiries/${id}`)
      .set('Authorization', `Bearer ${adminLogin.body.token}`)
      .send({
        name: 'Updated Client Name',
        items: [{ partNumber: '6205', name: 'NBC 6205', quantity: 3, mrp: 500, discountPercentage: 48, rate: 260, amount: 780 }],
      });
    assert.strictEqual(updated.status, 200);
    assert.strictEqual(updated.body.data.name, 'Updated Client Name');
    assert.strictEqual(updated.body.data.subtotal, 780);

    const deleted = await request(server)
      .delete(`/api/v1/enquiries/${id}`)
      .set('Authorization', `Bearer ${adminLogin.body.token}`);
    assert.strictEqual(deleted.status, 200);
    assert.strictEqual(deleted.body.success, true);
  });

  it('GET /api/v1/services should return services pagination', async () => {
    const res = await request(server).get('/api/v1/services');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.pagination);
  });

  it('GET /api/v1/services/brands should return brands with discount rates', async () => {
    const res = await request(server).get('/api/v1/services/brands');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    const skf = res.body.data.find((b) => b.brand === 'SKF');
    if (skf) {
      assert.strictEqual(skf.discountPercentage, 10);
    }
  });

  it('GET /api/v1/services?brand=SKF should return SKF bearings', async () => {
    const res = await request(server).get('/api/v1/services?brand=SKF');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.ok(res.body.data.length > 0);
    res.body.data.forEach((p) => {
      assert.strictEqual(p.brand, 'SKF');
      assert.strictEqual(p.discountPercentage, 10);
    });
  });

  it('POST /api/v1/enquiries with RFQ type should create RFQ', async () => {
    const res = await request(server)
      .post('/api/v1/enquiries')
      .send({
        name: 'Test Procurement Head',
        email: 'test@mill.com',
        subject: 'Bulk RFQ Test',
        message: 'Looking for 50 pcs 6204ZZ',
        enquiryType: 'rfq',
        brand: 'HCH',
        partNumber: '6204zz',
        quantity: 50,
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.status, 'new');
    assert.strictEqual(res.body.data.enquiryType, undefined);
    assert.strictEqual(res.body.data.items, undefined);
    assert.strictEqual(res.body.data.totalAmount, undefined);
  });

  it('creates quotations with long subjects and large product lists', async () => {
    const items = Array.from({ length: 175 }, (_, index) => ({
      partNumber: `BULK-PART-${index + 1}`,
      quantity: 1,
      rate: 10,
      amount: 10,
    }));
    const res = await request(server)
      .post('/api/v1/enquiries')
      .send({
        name: 'Bulk Quotation Customer',
        email: 'bulk-quotation@example.com',
        subject: `Quotation Request ${'many products '.repeat(20)}`,
        message: 'Please quote all selected products.',
        enquiryType: 'rfq',
        items,
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.status, 'new');
  });

  it('does not expose a customer quotation until an admin approves the request', async () => {
    const customerEmail = `quotation_customer_${Date.now()}@example.com`;
    const registration = await request(server)
      .post('/api/v1/auth/register')
      .send({ name: 'Quotation Customer', email: customerEmail, password: 'Password123!' });

    assert.strictEqual(registration.status, 201);
    const token = registration.body.token;
    const submission = await request(server)
      .post('/api/v1/enquiries')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Quotation Customer',
        email: customerEmail,
        subject: 'Quotation approval test',
        message: 'Please quote one component.',
        enquiryType: 'rfq',
        partNumber: 'TEST-PART',
        quantity: 1,
        targetPrice: 500,
        items: [{ partNumber: 'TEST-PART', quantity: 1, rate: 500, amount: 500 }],
      });

    assert.strictEqual(submission.status, 201);
    assert.strictEqual(submission.body.data.status, 'new');
    assert.strictEqual(submission.body.data.items, undefined);
    assert.strictEqual(submission.body.data.totalAmount, undefined);

    const profileQuotes = await request(server)
      .get('/api/v1/enquiries/my-quotations')
      .set('Authorization', `Bearer ${token}`);

    assert.strictEqual(profileQuotes.status, 200);
    assert.deepStrictEqual(profileQuotes.body.data, []);

    const adminLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'BalumuniAndAssociates@gmail.com', password: 'balumuni$987654' });
    assert.strictEqual(adminLogin.status, 200);

    const approval = await request(server)
      .patch(`/api/v1/enquiries/${submission.body.data.id}/approve`)
      .set('Authorization', `Bearer ${adminLogin.body.token}`)
      .send({ approvedPrice: 450 });
    assert.strictEqual(approval.status, 200);
    assert.strictEqual(typeof approval.body.emailSent, 'boolean');

    const approvedQuotes = await request(server)
      .get('/api/v1/enquiries/my-quotations')
      .set('Authorization', `Bearer ${token}`);
    assert.strictEqual(approvedQuotes.status, 200);
    assert.strictEqual(approvedQuotes.body.data.length, 1);
    assert.strictEqual(approvedQuotes.body.data[0].status, 'approved');
    assert.strictEqual(approvedQuotes.body.data[0].approvedPrice, 450);
  });

  it('POST /api/v1/auth/login with invalid password should fail', async () => {
    const res = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'balumuniandassociates@gmail.com', password: 'WrongPassword' });

    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.success, false);
  });

  it('POST /api/v1/auth/login with legacy default admin credentials should fail', async () => {
    const res = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@bizzolution.com', password: 'Admin@123456' });

    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.success, false);
  });

  it('POST /api/v1/auth/login with valid admin credentials should succeed and allow admin access', async () => {
    const res = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: '  BalumuniAndAssociates@gmail.com ', password: 'balumuni$987654' });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.user.role, 'admin');
    assert.strictEqual(res.body.user.email, 'balumuniandassociates@gmail.com');
    assert.ok(res.body.token);

    const adminRes = await request(server)
      .get('/api/v1/stats/overview')
      .set('Authorization', `Bearer ${res.body.token}`);

    assert.strictEqual(adminRes.status, 200);
    assert.strictEqual(adminRes.body.success, true);
  });

  it('Non-admin customer credentials should not enter admin endpoints', async () => {
    const customerEmail = `nonadmin_${Date.now()}@example.com`;
    const regRes = await request(server)
      .post('/api/v1/auth/register')
      .send({ name: 'Regular Customer', email: customerEmail, password: 'Password123!' });

    assert.strictEqual(regRes.status, 201);
    assert.strictEqual(regRes.body.user.role, 'customer');

    const adminRes = await request(server)
      .get('/api/v1/stats/overview')
      .set('Authorization', `Bearer ${regRes.body.token}`);

    assert.strictEqual(adminRes.status, 403);
    assert.strictEqual(adminRes.body.success, false);
  });

  it('GET /api/v1/pdf-catalog?brand=NonExistentBrand should return 0 products and pdfFound=false', async () => {
    const res = await request(server).get('/api/v1/pdf-catalog?brand=NonExistentBrand999');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.totalProducts, 0);
    assert.strictEqual(res.body.data.pdfFound, false);
    assert.deepStrictEqual(res.body.data.categories, []);
  });

  it('GET /api/v1/pdf-catalog?category=non-existent-category should return pdfFound=false', async () => {
    const res = await request(server).get('/api/v1/pdf-catalog?category=non-existent-category-xyz');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.pdfFound, false);
    assert.strictEqual(res.body.data.totalProducts, 0);
    assert.deepStrictEqual(res.body.data.categories, []);
  });

  const getJson = async (urlPath) => {
    const port = server.address().port;
    const response = await fetch(`http://127.0.0.1:${port}${urlPath}`);
    const body = await response.json();
    return { status: response.status, body };
  };

  it('GET /api/v1/pdf-catalog supports full pagination and per-catalog full product loading', async () => {
    const res = await getJson('/api/v1/pdf-catalog?page=1&limit=100');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    const catalogs = res.body.data.catalogs || [];
    if (catalogs.length > 0) {
      assert.strictEqual(res.body.data.pdfFound, true);
      assert.ok(res.body.data.pagination);
      assert.ok(res.body.data.returnedProducts <= 100);
      const targetCatalog =
        catalogs.find((c) => (c.totalProducts || 0) > 80 && (c.totalProducts || 0) < 2000) ||
        catalogs.find((c) => (c.totalProducts || 0) > 0) ||
        catalogs[0];
      const catRes = await getJson(`/api/v1/pdf-catalog?catalogId=${targetCatalog._id}`);
      assert.strictEqual(catRes.status, 200);
      assert.strictEqual(catRes.body.data.pdfFound, true);
      assert.strictEqual(catRes.body.data.returnedProducts, catRes.body.data.totalProducts);
    }
  });

  it('GET /api/v1/pdf-catalog supports space-less search queries like A18 and D05B01SS01', async () => {
    const resA18 = await getJson('/api/v1/pdf-catalog?brand=PIX&search=A18');
    assert.strictEqual(resA18.status, 200);
    assert.strictEqual(resA18.body.success, true);
    const prodsA18 = (resA18.body.data.categories || []).flatMap((c) =>
      (c.subcategories || []).flatMap((s) => s.products || [])
    );
    assert.ok(
      prodsA18.some((p) => p.partNumber.replace(/\s+/g, '').toUpperCase() === 'A18'),
      'Space-less search "A18" should match "A 18"'
    );

    const resDia = await getJson('/api/v1/pdf-catalog?brand=Diamond&search=D05B01SS01');
    assert.strictEqual(resDia.status, 200);
    assert.strictEqual(resDia.body.success, true);
    const prodsDia = (resDia.body.data.categories || []).flatMap((c) =>
      (c.subcategories || []).flatMap((s) => s.products || [])
    );
    assert.ok(
      prodsDia.some((p) => p.partNumber.replace(/\s+/g, '').toUpperCase() === 'D05B01SS01'),
      'Space-less search "D05B01SS01" should match "D05B 01 SS01"'
    );
  });

  it('GET /api/v1/pdf-catalog paginated brand & unfiltered queries return exact non-missing product totals', async () => {
    const skfPage1 = await getJson('/api/v1/pdf-catalog?brand=SKF&page=1&limit=2500');
    assert.strictEqual(skfPage1.status, 200);
    assert.strictEqual(skfPage1.body.success, true);
    const skfTotal = skfPage1.body.data.totalProducts;
    const skfPages = skfPage1.body.data.pagination?.totalPages || 1;
    let skfReturned = skfPage1.body.data.returnedProducts;

    for (let p = 2; p <= skfPages; p++) {
      const pRes = await getJson(`/api/v1/pdf-catalog?brand=SKF&page=${p}&limit=2500`);
      assert.strictEqual(pRes.status, 200);
      skfReturned += pRes.body.data.returnedProducts;
    }
    assert.strictEqual(skfReturned, skfTotal, `Sum of SKF paginated products (${skfReturned}) must equal totalProducts (${skfTotal})`);
    assert.ok(skfTotal >= 5200, `Expected SKF catalog to have >= 5200 items, got ${skfTotal}`);

    const allPage1 = await getJson('/api/v1/pdf-catalog?page=1&limit=2500');
    assert.strictEqual(allPage1.status, 200);
    assert.strictEqual(allPage1.body.success, true);
    assert.strictEqual(allPage1.body.data.returnedProducts, Math.min(2500, allPage1.body.data.totalProducts));
  });
});
