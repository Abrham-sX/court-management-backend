const fs = require('fs');
const path = require('path');

function cleanDir(dir) {
  fs.readdirSync(dir).forEach((file) => {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      if (file !== 'node_modules') {
        cleanDir(fullPath);
      }
      return;
    }

    if (file.endsWith('.js')) {
      const content = fs.readFileSync(fullPath, 'utf8');
      fs.writeFileSync(fullPath, content, { encoding: 'utf8' });
      console.log(`${fullPath} cleaned`);
    }
  });
}

cleanDir(__dirname);
