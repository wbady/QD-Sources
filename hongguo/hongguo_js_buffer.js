// JavaScriptCore 下的最小化 Node Buffer 兼容层。
// 仅供红果 resolver bundle 使用：该 bundle 会自行 patch Buffer.prototype.slice/copy，
// 因此这里把 Buffer.prototype 直接指向 Uint8Array.prototype，保证 patch 落到同一原型上。
(function (global) {
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  var HEX = '0123456789abcdef';

  function utf8Encode(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        var c2 = str.charCodeAt(i + 1);
        if (c2 >= 0xdc00 && c2 <= 0xdfff) {
          i++;
          var cp = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
          out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f),
                   0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
        } else {
          out.push(0xef, 0xbf, 0xbd);
        }
      } else if (c >= 0xd800 && c <= 0xdfff) {
        out.push(0xef, 0xbf, 0xbd);
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return out;
  }

  function utf8Decode(bytes) {
    var str = '';
    for (var i = 0; i < bytes.length;) {
      var b = bytes[i];
      if (b < 0x80) {
        str += String.fromCharCode(b);
        i += 1;
      } else if (b < 0xe0 && i + 1 < bytes.length) {
        str += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f));
        i += 2;
      } else if (b < 0xf0 && i + 2 < bytes.length) {
        str += String.fromCharCode(((b & 0x0f) << 12) |
          ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f));
        i += 3;
      } else if (i + 3 < bytes.length) {
        var cp = ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) |
          ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f);
        cp -= 0x10000;
        str += String.fromCharCode(0xd800 | (cp >> 10), 0xdc00 | (cp & 0x3ff));
        i += 4;
      } else {
        i += 1;
      }
    }
    return str;
  }

  function hexDecode(str) {
    var out = [];
    for (var i = 0; i + 1 < str.length; i += 2) {
      var v = parseInt(str.substr(i, 2), 16);
      out.push(isNaN(v) ? 0 : v);
    }
    return out;
  }

  function hexEncode(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) {
      var v = bytes[i] & 0xff;
      s += HEX.charAt(v >> 4) + HEX.charAt(v & 15);
    }
    return s;
  }

  function base64Decode(str) {
    var clean = String(str).replace(/[^A-Za-z0-9+/=]/g, '');
    var out = [];
    var acc = 0;
    var bits = 0;
    for (var i = 0; i < clean.length; i++) {
      var ch = clean.charAt(i);
      if (ch === '=') break;
      var v = B64.indexOf(ch);
      if (v < 0) continue;
      acc = (acc << 6) | v;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out.push((acc >> bits) & 0xff);
      }
    }
    return out;
  }

  function base64Encode(bytes) {
    var s = '';
    var acc = 0;
    var bits = 0;
    for (var i = 0; i < bytes.length; i++) {
      acc = (acc << 8) | (bytes[i] & 0xff);
      bits += 8;
      while (bits >= 6) {
        bits -= 6;
        s += B64.charAt((acc >> bits) & 63);
      }
    }
    if (bits > 0) s += B64.charAt((acc << (6 - bits)) & 63);
    while (s.length % 4) s += '=';
    return s;
  }

  function makeView(arr) {
    var view = new Uint8Array(arr.length);
    for (var i = 0; i < arr.length; i++) view[i] = arr[i] & 0xff;
    return view;
  }

  function Buffer(arg, encoding) {
    return Buffer.from(arg, encoding);
  }
  Buffer.prototype = Uint8Array.prototype;
  Buffer.byteLength = function (value, encoding) {
    if (typeof value === 'string') {
      if (encoding === 'hex') return Math.floor(value.length / 2);
      if (encoding === 'base64') return base64Decode(value).length;
      return utf8Encode(value).length;
    }
    return value.length;
  };
  Buffer.isBuffer = function (value) { return value instanceof Uint8Array; };
  Buffer.from = function (value, encoding) {
    if (typeof value === 'string') {
      if (encoding === 'hex') return makeView(hexDecode(value));
      if (encoding === 'base64') return makeView(base64Decode(value));
      if (encoding === 'latin1' || encoding === 'binary') {
        var out = [];
        for (var j = 0; j < value.length; j++) out.push(value.charCodeAt(j) & 0xff);
        return makeView(out);
      }
      return makeView(utf8Encode(value));
    }
    if (typeof value === 'number') return Buffer.alloc(value);
    if (value && typeof value.length === 'number') {
      var view = new Uint8Array(value.length);
      for (var i = 0; i < value.length; i++) view[i] = value[i] & 0xff;
      return view;
    }
    return Buffer.alloc(0);
  };
  Buffer.alloc = function (size, fill, encoding) {
    var view = new Uint8Array(size);
    if (fill !== undefined && size > 0) {
      var bytes = typeof fill === 'string' ? Buffer.from(fill, encoding) : [fill & 0xff];
      for (var i = 0; i < size; i++) view[i] = bytes[i % bytes.length];
    }
    return view;
  };
  Buffer.concat = function (list, total) {
    var n = total;
    if (n === undefined) {
      n = 0;
      for (var i = 0; i < list.length; i++) n += list[i].length;
    }
    var out = new Uint8Array(n);
    var off = 0;
    for (var k = 0; k < list.length && off < n; k++) {
      var item = list[k];
      var take = Math.min(item.length, n - off);
      for (var j = 0; j < take; j++) out[off + j] = item[j];
      off += take;
    }
    return out;
  };

  Uint8Array.prototype.toString = function (encoding, start, end) {
    var bytes = this;
    if (start !== undefined || end !== undefined) {
      var s = start || 0;
      var e = end === undefined ? bytes.length : end;
      var sliced = new Uint8Array(Math.max(0, e - s));
      for (var i = 0; i < sliced.length; i++) sliced[i] = bytes[s + i];
      bytes = sliced;
    }
    if (encoding === 'hex') return hexEncode(bytes);
    if (encoding === 'base64') return base64Encode(bytes);
    if (encoding === 'latin1' || encoding === 'binary') {
      var str = '';
      for (var j = 0; j < bytes.length; j++) str += String.fromCharCode(bytes[j]);
      return str;
    }
    return utf8Decode(bytes);
  };
  Uint8Array.prototype.equals = function (other) {
    if (!other || other.length !== this.length) return false;
    for (var i = 0; i < this.length; i++) if (this[i] !== other[i]) return false;
    return true;
  };

  Uint8Array.prototype.writeUInt32LE = function (value, offset) {
    var v = value >>> 0;
    this[offset] = v & 0xff;
    this[offset + 1] = (v >>> 8) & 0xff;
    this[offset + 2] = (v >>> 16) & 0xff;
    this[offset + 3] = (v >>> 24) & 0xff;
    return offset + 4;
  };
  Uint8Array.prototype.writeUInt32BE = function (value, offset) {
    var v = value >>> 0;
    this[offset] = (v >>> 24) & 0xff;
    this[offset + 1] = (v >>> 16) & 0xff;
    this[offset + 2] = (v >>> 8) & 0xff;
    this[offset + 3] = v & 0xff;
    return offset + 4;
  };
  Uint8Array.prototype.readUInt32LE = function (offset) {
    return (this[offset] | (this[offset + 1] << 8) |
      (this[offset + 2] << 16) | (this[offset + 3] << 24)) >>> 0;
  };
  Uint8Array.prototype.readUInt32BE = function (offset) {
    return ((this[offset] << 24) | (this[offset + 1] << 16) |
      (this[offset + 2] << 8) | this[offset + 3]) >>> 0;
  };
  Uint8Array.prototype.readUInt16LE = function (offset) {
    return (this[offset] | (this[offset + 1] << 8)) >>> 0;
  };
  Uint8Array.prototype.writeFloatLE = function (value, offset) {
    var bytes = new Uint8Array(4);
    var view = new DataView(bytes.buffer);
    view.setFloat32(0, value, true);
    for (var i = 0; i < 4; i++) this[offset + i] = bytes[i];
    return offset + 4;
  };

  global.Buffer = Buffer;
})(typeof globalThis !== 'undefined' ? globalThis : this);
