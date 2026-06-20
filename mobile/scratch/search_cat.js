const fs = require('fs');
const list = fs.readFileSync('scratch/all_icons.txt', 'utf8').split('\n');
const search = (k) => {
  const matches = list.filter(item => item.toLowerCase().includes(k.toLowerCase()));
  console.log(`Search "${k}":`, matches);
};
['restaurant', 'shop', 'cart', 'game', 'home', 'hospital', 'book', 'card', 'more'].forEach(search);
