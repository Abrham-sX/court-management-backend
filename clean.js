const fs = require('fs');
const path = require('path');

const files = ['server.js', 'config/database.js'];

files.forEach((file) => {
  const fullPath = path.join(__dirname, file);
  const content = fs.readFileSync(fullPath, 'utf8');
  fs.writeFileSync(fullPath, content, { encoding: 'utf8' });
  console.log(`${file} cleaned`);
});
