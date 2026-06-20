const fs = require('fs');
const list = fs.readFileSync('scratch/all_icons.txt', 'utf8').split('\n');
const search = (k) => {
  const matches = list.filter(item => item.toLowerCase().includes(k.toLowerCase()));
  console.log(`Search "${k}":`, matches);
};
['wrench', 'key', 'shield', 'map', 'pin', 'compass', 'flag', 'heart', 'star', 'award', 'trophy', 'medal', 'settings', 'tools', 'time', 'timer', 'history', 'speed', 'dashboard', 'gauge'].forEach(search);
