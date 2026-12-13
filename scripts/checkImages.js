const fs = require('fs');
const path = require('path');

const text = fs.readFileSync('frontend/src/utils/officialBrandsData.js', 'utf8');
const images = [...text.matchAll(/image:\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
const logos = [...text.matchAll(/logo:\s*['"]([^'"]+)['"]/g)].map(m => m[1]);

console.log('Unique images in officialBrandsData.js:');
const uniqueImages = Array.from(new Set(images));
console.log(uniqueImages);

console.log('\nUnique logos in officialBrandsData.js:');
const uniqueLogos = Array.from(new Set(logos));
console.log(uniqueLogos);

console.log('\nChecking existence of unique images in frontend/public:');
uniqueImages.forEach(img => {
  const p = path.join('frontend/public', img);
  const exists = fs.existsSync(p);
  console.log(`${exists ? 'OK' : 'MISSING'}: ${img} -> ${p}`);
});

console.log('\nChecking existence of unique logos in frontend/public:');
uniqueLogos.forEach(logo => {
  const p = path.join('frontend/public', logo);
  const exists = fs.existsSync(p);
  console.log(`${exists ? 'OK' : 'MISSING'}: ${logo} -> ${p}`);
});
