const fs = require('fs');
const content = fs.readFileSync('c:\\Users\\ltluo\\OneDrive\\工作\\project\\familyhub\\mobile\\src\\uni_modules\\tm-ui\\css\\remixicon.min.css', 'utf8');
const matches = content.match(/\.ri-[a-zA-Z0-9-]+/g);
if (matches) {
  const uniq = Array.from(new Set(matches.map(m => m.replace('.ri-', ''))));
  fs.writeFileSync('c:\\Users\\ltluo\\OneDrive\\工作\\project\\familyhub\\mobile\\scratch\\all_icons.txt', uniq.sort().join('\n'));
  console.log('Saved all unique icons to all_icons.txt. Total:', uniq.length);
}
