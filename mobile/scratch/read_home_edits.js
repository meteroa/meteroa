const fs = require('fs');

try {
  let fileContent = '';
  // Try reading as UTF-16LE first
  try {
    const raw = fs.readFileSync('mobile/scratch/previous_home_edit.json');
    if (raw[0] === 0xff && raw[1] === 0xfe) {
      fileContent = raw.toString('utf16le');
    } else if (raw[0] === 0xfe && raw[1] === 0xff) {
      // Big endian, though unlikely on Windows
      console.log('Detected UTF-16BE');
      fileContent = raw.toString('utf16le'); // Node.js doesn't natively support utf16be, but we'll try
    } else {
      fileContent = raw.toString('utf8');
    }
  } catch (e) {
    fileContent = fs.readFileSync('mobile/scratch/previous_home_edit.json', 'utf8');
  }

  // Remove BOM if present
  if (fileContent.charCodeAt(0) === 0xFEFF) {
    fileContent = fileContent.substring(1);
  }

  const tc = JSON.parse(fileContent);
  
  let chunks = tc.args.ReplacementChunks;
  if (typeof chunks === 'string') {
    chunks = JSON.parse(chunks);
  }
  
  chunks.forEach((chunk, i) => {
    console.log(`CHUNK ${i}: StartLine=${chunk.StartLine}, EndLine=${chunk.EndLine}`);
    fs.writeFileSync(`mobile/scratch/chunk_${i}_target.txt`, chunk.TargetContent);
    fs.writeFileSync(`mobile/scratch/chunk_${i}_replacement.txt`, chunk.ReplacementContent);
    console.log(`Wrote chunk_${i} files successfully.`);
  });
} catch (e) {
  console.error("Failed to parse previous_home_edit.json:", e);
}
