const fs = require('fs');
const list = fs.readFileSync('scratch/all_icons.txt', 'utf8').split('\n');
const search = (k) => {
  const matches = list.filter(item => item.toLowerCase().includes(k.toLowerCase()));
  console.log(`Search "${k}":`, matches);
};
['power', 'bolt', 'energy', 'battery', 'charge', 'fuel', 'gas', 'plug', 'flash', 'oil', 'pump', 'station', 'electric', 'thunder'].forEach(search);
