const fs = require('fs');
const list = fs.readFileSync('c:\\Users\\ltluo\\OneDrive\\工作\\project\\familyhub\\mobile\\scratch\\all_icons.txt', 'utf8').split('\n');
const search = (k) => {
  const matches = list.filter(item => item.includes(k));
  console.log(`Keyword "${k}":`, matches);
};
const keywords = ['battery', 'plug', 'charging', 'flash', 'oil', 'pump', 'station', 'steering', 'gas', 'fuel', 'bill', 'money', 'safe', 'shield', 'wallet', 'dollar', 'card', 'cost', 'percent', 'edit', 'write', 'note', 'calendar', 'todo', 'task', 'list', 'group', 'team', 'member', 'relation', 'family', 'chart', 'bar', 'pie', 'line', 'trend', 'data', 'download', 'upload', 'export', 'arrow', 'check', 'notification', 'bell', 'moon', 'sun', 'information', 'info', 'book', 'coins', 'user', 'settings', 'more'];
keywords.forEach(search);
