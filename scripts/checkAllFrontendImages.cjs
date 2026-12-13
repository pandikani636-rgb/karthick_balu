const fs = require('fs');
const path = require('path');

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    if (isDirectory) {
      if (f !== 'node_modules' && f !== '.git' && f !== 'dist') {
        walkDir(dirPath, callback);
      }
    } else {
      callback(dirPath);
    }
  });
}

const imageRegex = /['"](\/[a-zA-Z0-9_\-\.\/ %]+\.(?:png|jpg|jpeg|webp|svg|gif))['"]/g;
const foundPaths = new Set();
const foundInFiles = {};

walkDir('frontend/src', filePath => {
  const content = fs.readFileSync(filePath, 'utf8');
  let match;
  while ((match = imageRegex.exec(content)) !== null) {
    const imgPath = match[1];
    foundPaths.add(imgPath);
    if (!foundInFiles[imgPath]) foundInFiles[imgPath] = [];
    foundInFiles[imgPath].push(filePath);
  }
});

console.log(`Found ${foundPaths.size} unique image references in frontend/src.`);
const missing = [];
const ok = [];

foundPaths.forEach(imgPath => {
  const decoded = decodeURIComponent(imgPath);
  const localFrontendPath = path.join('frontend/public', decoded);
  const localRootPath = path.join('public', decoded);
  const localBackendPath = path.join('backend/public', decoded);

  const existsInFrontend = fs.existsSync(localFrontendPath);
  const existsInRoot = fs.existsSync(localRootPath);
  const existsInBackend = fs.existsSync(localBackendPath);

  if (existsInFrontend) {
    ok.push(imgPath);
  } else {
    missing.push({
      imgPath,
      files: foundInFiles[imgPath],
      existsInRoot,
      existsInBackend,
      checked: localFrontendPath
    });
  }
});

console.log(`OK in frontend/public: ${ok.length}`);
console.log(`MISSING in frontend/public: ${missing.length}`);
missing.forEach(m => {
  console.log('--- MISSING ---:', m.imgPath);
  console.log('  Referenced in:', m.files);
  console.log('  Exists in root public?', m.existsInRoot);
  console.log('  Exists in backend public?', m.existsInBackend);
});
