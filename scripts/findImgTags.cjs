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

const imgUsages = [];

walkDir('frontend/src', filePath => {
  if (!filePath.endsWith('.jsx')) return;
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  lines.forEach((line, idx) => {
    if (line.includes('<img') || line.includes('src={')) {
      if (line.includes('<img')) {
        imgUsages.push({
          file: filePath,
          line: idx + 1,
          snippet: line.trim()
        });
      }
    }
  });
});

console.log(`Found ${imgUsages.length} <img tags in frontend/src:`);
imgUsages.forEach(u => {
  console.log(`${u.file}:${u.line} -> ${u.snippet}`);
});
