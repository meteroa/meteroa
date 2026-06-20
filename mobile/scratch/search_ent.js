const fs = require('fs');
const list = fs.readFileSync('scratch/all_icons.txt', 'utf8').split('\n');
const search = (k) => {
  const matches = list.filter(item => item.toLowerCase().includes(k.toLowerCase()));
  console.log(`Search "${k}":`, matches);
};
['music', 'cup', 'gamepad', 'film', 'play', 'tv', 'headphone', 'bowl', 'drink', 'wine'].forEach(search);
