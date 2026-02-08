#!/usr/bin/env node
// Generates minimal valid PNG icon files for the PWA.
// Each icon is a dark background (#1a1a2e) with ">_" in accent color (#e94560).

var fs = require("fs");
var path = require("path");
var zlib = require("zlib");

var BG = { r: 0x1a, g: 0x1a, b: 0x2e };
var FG = { r: 0xe9, g: 0x45, b: 0x60 };

var GLYPHS = {
  ">": ["10000","01000","00100","00010","00100","01000","10000"],
  "_": ["00000","00000","00000","00000","00000","00000","11111"]
};

function buildTextBitmap() {
  var combined = [];
  for (var r = 0; r < 7; r++) {
    combined.push(GLYPHS[">"][r] + "0" + GLYPHS["_"][r]);
  }
  return combined;
}

function crc32(buf) {
  var crc = 0xffffffff;
  for (var i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (var j = 0; j < 8; j++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  var typeAndData = Buffer.concat([Buffer.from(type, "ascii"), data]);
  var len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  var crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(typeAndData));
  return Buffer.concat([len, typeAndData, crcBuf]);
}

function generatePNG(width, height) {
  var textBitmap = buildTextBitmap();
  var textH = textBitmap.length;
  var textW = textBitmap[0].length;
  var scale = Math.max(1, Math.floor(Math.min(width, height) * 0.4 / Math.max(textW, textH)));
  var glyphPxW = textW * scale;
  var glyphPxH = textH * scale;
  var offsetX = Math.floor((width - glyphPxW) / 2);
  var offsetY = Math.floor((height - glyphPxH) / 2);
  var rowBytes = 1 + width * 4;
  var raw = Buffer.alloc(rowBytes * height);

  for (var y = 0; y < height; y++) {
    var rowOff = y * rowBytes;
    raw[rowOff] = 0;
    for (var x = 0; x < width; x++) {
      var colour = BG;
      var gx = x - offsetX;
      var gy = y - offsetY;
      if (gx >= 0 && gx < glyphPxW && gy >= 0 && gy < glyphPxH) {
        var charCol = Math.floor(gx / scale);
        var charRow = Math.floor(gy / scale);
        if (textBitmap[charRow][charCol] === "1") colour = FG;
      }
      var px = rowOff + 1 + x * 4;
      raw[px] = colour.r;
      raw[px + 1] = colour.g;
      raw[px + 2] = colour.b;
      raw[px + 3] = 0xff;
    }
  }

  var compressed = zlib.deflateSync(raw, { level: 9 });
  var signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  var ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([signature, pngChunk("IHDR", ihdr), pngChunk("IDAT", compressed), pngChunk("IEND", Buffer.alloc(0))]);
}

var outDir = path.resolve(__dirname, "..", "web", "icons");
fs.mkdirSync(outDir, { recursive: true });

[
  { name: "icon-192.png", size: 192 },
  { name: "icon-512.png", size: 512 },
  { name: "apple-touch-icon.png", size: 180 }
].forEach(function(icon) {
  var png = generatePNG(icon.size, icon.size);
  var dest = path.join(outDir, icon.name);
  fs.writeFileSync(dest, png);
  console.log("  wrote " + dest + "  (" + icon.size + "x" + icon.size + ", " + png.length + " bytes)");
});

console.log("Done");
