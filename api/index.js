// Global DOM polyfills for pdf-parse / pdfjs-dist in serverless Node.js
if (!globalThis.DOMMatrix) {
  globalThis.DOMMatrix = class DOMMatrix {
    constructor() {
      this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0;
      this.m11 = 1; this.m12 = 0; this.m13 = 0; this.m14 = 0;
      this.m21 = 0; this.m22 = 1; this.m23 = 0; this.m24 = 0;
      this.m31 = 0; this.m32 = 0; this.m33 = 1; this.m34 = 0;
      this.m41 = 0; this.m42 = 0; this.m43 = 0; this.m44 = 1;
      this.is2D = true;
      this.isIdentity = true;
    }
    scale() { return this; }
    translate() { return this; }
    multiply() { return this; }
  };
}
if (!globalThis.Path2D) globalThis.Path2D = class Path2D {};
if (!globalThis.ImageData) globalThis.ImageData = class ImageData {};

import app from '../backend/src/app.js';
import { connectDB } from '../backend/src/config/db.js';

const applyCorsHeaders = (req, res) => {
  const origin = req.headers?.origin;
  if (
    origin &&
    (origin.endsWith('.vercel.app') ||
      origin.startsWith('http://localhost') ||
      origin.startsWith('http://127.0.0.1') ||
      origin === process.env.FRONTEND_URL)
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  }
};

export default async function handler(req, res) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  try {
    await connectDB();
  } catch (dbError) {
    console.error('[Vercel Serverless DB Error]', dbError);
    return res.status(500).json({
      success: false,
      message: 'Database connection failed. Please check MONGODB_URI in Vercel Project Settings.',
      error: dbError.message,
    });
  }

  return app(req, res);
}
