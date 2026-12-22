// Zips dist/ into hextide-itch.zip, with index.html at the root as itch.io expects.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url)), dist = join(root, 'dist'), out = join(root, 'hextide-itch.zip');
const files = readdirSync(dist, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => join(f.parentPath, f.name));

const locals = [], central = [];
let offset = 0;
for (const file of files) {
  const name = Buffer.from(relative(dist, file).split(sep).join('/')), raw = readFileSync(file), data = deflateRawSync(raw, { level: 9 });
  const meta = Buffer.alloc(26); // fields shared by the local and central headers
  meta.writeUInt16LE(20, 0); meta.writeUInt16LE(0x800, 2); meta.writeUInt16LE(8, 4); meta.writeUInt16LE(0, 6); meta.writeUInt16LE(0x5a21, 8);
  meta.writeUInt32LE(crc32(raw), 10); meta.writeUInt32LE(data.length, 14); meta.writeUInt32LE(raw.length, 18); meta.writeUInt16LE(name.length, 22);
  locals.push(Buffer.from('PK\x03\x04', 'latin1'), meta, name, data);
  const tail = Buffer.alloc(14); tail.writeUInt32LE(offset, 10);
  central.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), meta, tail, name);
  offset += 30 + name.length + data.length;
}
const dir = Buffer.concat(central), end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
writeFileSync(out, Buffer.concat([...locals, dir, end]));
console.log(`${files.length} files -> ${out} (${((offset + dir.length + 22) / 1024 / 1024).toFixed(2)} MB)`);
