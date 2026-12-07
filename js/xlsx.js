(function (root) {
  "use strict";

  // Minimal .xlsx writer and reader with no outside library, so the app still works offline.
  // The writer stores files uncompressed in the zip. The reader handles stored and
  // deflate-compressed entries (Excel compresses on save) using the built-in DecompressionStream.

  const STYLE_INDEX = Object.freeze({
    normal: 0,
    header: 1,
    locked: 2,
    required: 3,
    optional: 4,
    title: 5,
    legendRequired: 6,
    legendOptional: 7,
    legendLocked: 8
  });

  // ---------- CRC-32 ----------
  const CRC_TABLE = (function () {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let index = 0; index < bytes.length; index += 1) {
      crc = CRC_TABLE[(crc ^ bytes[index]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function utf8(text) {
    return new TextEncoder().encode(String(text));
  }

  function decodeUtf8(bytes) {
    return new TextDecoder("utf-8").decode(bytes);
  }

  // ---------- Zip writing ----------
  function writeZip(entries) {
    // entries: [{ name, data: Uint8Array, compressed?: Uint8Array }]
    const chunks = [];
    const central = [];
    let offset = 0;
    entries.forEach(function (entry) {
      const nameBytes = utf8(entry.name);
      const data = entry.data;
      const stored = entry.compressed || data;
      const method = entry.compressed ? 8 : 0;
      const crc = crc32(data);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x0800, true); // UTF-8 names
      local.setUint16(8, method, true);
      local.setUint16(10, 0, true); // time 00:00
      local.setUint16(12, 0x21, true); // date 1980-01-01
      local.setUint32(14, crc, true);
      local.setUint32(18, stored.length, true);
      local.setUint32(22, data.length, true);
      local.setUint16(26, nameBytes.length, true);
      local.setUint16(28, 0, true);
      chunks.push(new Uint8Array(local.buffer), nameBytes, stored);

      const header = new DataView(new ArrayBuffer(46));
      header.setUint32(0, 0x02014b50, true);
      header.setUint16(4, 20, true);
      header.setUint16(6, 20, true);
      header.setUint16(8, 0x0800, true);
      header.setUint16(10, method, true);
      header.setUint16(12, 0, true);
      header.setUint16(14, 0x21, true);
      header.setUint32(16, crc, true);
      header.setUint32(20, stored.length, true);
      header.setUint32(24, data.length, true);
      header.setUint16(28, nameBytes.length, true);
      header.setUint32(42, offset, true);
      central.push(new Uint8Array(header.buffer), nameBytes);
      offset += 30 + nameBytes.length + stored.length;
    });
    const centralSize = central.reduce(function (sum, part) { return sum + part.length; }, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, entries.length, true);
    end.setUint16(10, entries.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    const parts = chunks.concat(central, [new Uint8Array(end.buffer)]);
    const total = parts.reduce(function (sum, part) { return sum + part.length; }, 0);
    const output = new Uint8Array(total);
    let position = 0;
    parts.forEach(function (part) {
      output.set(part, position);
      position += part.length;
    });
    return output;
  }

  async function streamTransform(bytes, stream) {
    const response = new Response(new Blob([bytes]).stream().pipeThrough(stream));
    return new Uint8Array(await response.arrayBuffer());
  }

  async function writeZipDeflated(files) {
    if (typeof CompressionStream !== "function") throw new Error("This browser cannot compress zip files.");
    const entries = [];
    for (const file of files) {
      entries.push({
        name: file.name,
        data: file.data,
        compressed: await streamTransform(file.data, new CompressionStream("deflate-raw"))
      });
    }
    return writeZip(entries);
  }

  // ---------- Zip reading ----------
  async function readZip(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let endOffset = -1;
    for (let index = bytes.length - 22; index >= Math.max(0, bytes.length - 65557); index -= 1) {
      if (view.getUint32(index, true) === 0x06054b50) {
        endOffset = index;
        break;
      }
    }
    if (endOffset < 0) throw new Error("This file is not a valid .xlsx workbook.");
    const count = view.getUint16(endOffset + 10, true);
    let pointer = view.getUint32(endOffset + 16, true);
    if (pointer === 0xFFFFFFFF) throw new Error("Large (ZIP64) workbooks are not supported.");
    const files = new Map();
    for (let entry = 0; entry < count; entry += 1) {
      if (pointer + 46 > bytes.length || view.getUint32(pointer, true) !== 0x02014b50) {
        throw new Error("This file is not a valid .xlsx workbook.");
      }
      const method = view.getUint16(pointer + 10, true);
      const compressedSize = view.getUint32(pointer + 20, true);
      const nameLength = view.getUint16(pointer + 28, true);
      const extraLength = view.getUint16(pointer + 30, true);
      const commentLength = view.getUint16(pointer + 32, true);
      const localOffset = view.getUint32(pointer + 42, true);
      const name = decodeUtf8(bytes.subarray(pointer + 46, pointer + 46 + nameLength));
      if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error("This file is not a valid .xlsx workbook.");
      const localNameLength = view.getUint16(localOffset + 26, true);
      const localExtraLength = view.getUint16(localOffset + 28, true);
      const start = localOffset + 30 + localNameLength + localExtraLength;
      files.set(name, { method: method, data: bytes.subarray(start, start + compressedSize) });
      pointer += 46 + nameLength + extraLength + commentLength;
    }
    return {
      has: function (name) { return files.has(name); },
      names: function () { return Array.from(files.keys()); },
      text: async function (name) {
        const file = files.get(name);
        if (!file) return null;
        if (file.method === 0) return decodeUtf8(file.data);
        if (file.method === 8) {
          if (typeof DecompressionStream !== "function") throw new Error("This browser cannot read compressed workbooks.");
          return decodeUtf8(await streamTransform(file.data, new DecompressionStream("deflate-raw")));
        }
        throw new Error("This workbook uses an unsupported compression method.");
      }
    };
  }

  // ---------- XML helpers ----------
  function escapeXml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  }

  function unescapeXml(value) {
    return String(value).replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, function (_, code) {
      if (code === "amp") return "&";
      if (code === "lt") return "<";
      if (code === "gt") return ">";
      if (code === "quot") return "\"";
      if (code === "apos") return "'";
      if (code[1] === "x") return String.fromCodePoint(parseInt(code.slice(2), 16));
      return String.fromCodePoint(parseInt(code.slice(1), 10));
    });
  }

  function attribute(tag, name) {
    const match = new RegExp("\\s" + name + "=\"([^\"]*)\"").exec(tag);
    return match ? unescapeXml(match[1]) : null;
  }

  function textRuns(xml) {
    // Joins every <t> element's text, which covers plain and rich-text strings.
    let text = "";
    const pattern = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g;
    let match;
    while ((match = pattern.exec(xml))) text += match[1] ? unescapeXml(match[1]) : "";
    return text;
  }

  function columnLetter(index) {
    let letter = "";
    let value = index + 1;
    while (value > 0) {
      const remainder = (value - 1) % 26;
      letter = String.fromCharCode(65 + remainder) + letter;
      value = Math.floor((value - 1) / 26);
    }
    return letter;
  }

  function columnIndex(reference) {
    const letters = /^[A-Z]+/.exec(reference)[0];
    let index = 0;
    for (let position = 0; position < letters.length; position += 1) {
      index = index * 26 + (letters.charCodeAt(position) - 64);
    }
    return index - 1;
  }

  // ---------- Workbook writing ----------
  const STYLES_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="3">' +
    '<font><sz val="11"/><color rgb="FF1C3442"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="14"/><color rgb="FF183C52"/><name val="Calibri"/></font>' +
    '</fonts>' +
    '<fills count="6">' +
    '<fill><patternFill patternType="none"/></fill>' +
    '<fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FF183C52"/><bgColor indexed="64"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFEDF2F4"/><bgColor indexed="64"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFFFE066"/><bgColor indexed="64"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFFFF6C7"/><bgColor indexed="64"/></patternFill></fill>' +
    '</fills>' +
    '<borders count="3">' +
    '<border><left/><right/><top/><bottom/><diagonal/></border>' +
    '<border><left style="thin"><color rgb="FFB9C8D0"/></left><right style="thin"><color rgb="FFB9C8D0"/></right>' +
    '<top style="thin"><color rgb="FFB9C8D0"/></top><bottom style="thin"><color rgb="FFB9C8D0"/></bottom><diagonal/></border>' +
    '<border><left style="medium"><color rgb="FFB7791F"/></left><right style="medium"><color rgb="FFB7791F"/></right>' +
    '<top style="medium"><color rgb="FFB7791F"/></top><bottom style="medium"><color rgb="FFB7791F"/></bottom><diagonal/></border>' +
    '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="9">' +
    // 0 normal
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    // 1 header
    '<xf numFmtId="49" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    // 2 locked gray text
    '<xf numFmtId="49" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>' +
    // 3 required input (yellow, unlocked)
    '<xf numFmtId="0" fontId="0" fillId="4" borderId="2" xfId="0" applyFill="1" applyBorder="1" applyProtection="1"><protection locked="0"/></xf>' +
    // 4 optional input (light yellow, unlocked)
    '<xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyProtection="1"><protection locked="0"/></xf>' +
    // 5 title
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    // 6 legend: required sample
    '<xf numFmtId="0" fontId="0" fillId="4" borderId="2" xfId="0" applyFill="1" applyBorder="1"/>' +
    // 7 legend: optional sample
    '<xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFill="1" applyBorder="1"/>' +
    // 8 legend: locked sample
    '<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1"/>' +
    '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>';

  function cellXml(reference, cell) {
    const style = STYLE_INDEX[cell.style || "normal"];
    const styleAttribute = style ? ' s="' + style + '"' : "";
    if (cell.value === null || cell.value === undefined || cell.value === "") {
      return '<c r="' + reference + '"' + styleAttribute + "/>";
    }
    if (typeof cell.value === "number" && Number.isFinite(cell.value)) {
      return '<c r="' + reference + '"' + styleAttribute + "><v>" + String(cell.value) + "</v></c>";
    }
    return '<c r="' + reference + '"' + styleAttribute + ' t="inlineStr"><is><t xml:space="preserve">' +
      escapeXml(cell.value) + "</t></is></c>";
  }

  function sharedCellXml(reference, cell, strings) {
    const style = STYLE_INDEX[cell.style || "normal"];
    const styleAttribute = style ? ' s="' + style + '"' : "";
    if (cell.value === null || cell.value === undefined || cell.value === "") {
      return '<c r="' + reference + '"' + styleAttribute + "/>";
    }
    if (typeof cell.value === "number" && Number.isFinite(cell.value)) {
      return '<c r="' + reference + '"' + styleAttribute + "><v>" + String(cell.value) + "</v></c>";
    }
    let index = strings.indexOf(String(cell.value));
    if (index < 0) {
      strings.push(String(cell.value));
      index = strings.length - 1;
    }
    return '<c r="' + reference + '"' + styleAttribute + ' t="s"><v>' + index + "</v></c>";
  }

  function sheetXml(sheet, strings) {
    const lastColumn = columnLetter(Math.max(1, sheet.columnWidths ? sheet.columnWidths.length : 1) - 1);
    let xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
    xml += '<dimension ref="A1:' + lastColumn + Math.max(1, sheet.rows.length) + '"/>';
    xml += '<sheetViews><sheetView workbookViewId="0"' + (sheet.selected ? ' tabSelected="1"' : "") + ">";
    if (sheet.freezeRows) {
      xml += '<pane ySplit="' + sheet.freezeRows + '" topLeftCell="A' + (sheet.freezeRows + 1) +
        '" activePane="bottomLeft" state="frozen"/>';
    }
    xml += "</sheetView></sheetViews>";
    xml += '<sheetFormatPr defaultRowHeight="15"/>';
    if (sheet.columnWidths && sheet.columnWidths.length) {
      xml += "<cols>" + sheet.columnWidths.map(function (width, index) {
        return '<col min="' + (index + 1) + '" max="' + (index + 1) + '" width="' + width + '" customWidth="1"/>';
      }).join("") + "</cols>";
    }
    xml += "<sheetData>";
    sheet.rows.forEach(function (row, rowIndex) {
      xml += '<row r="' + (rowIndex + 1) + '">';
      row.forEach(function (cell, columnIndexValue) {
        const reference = columnLetter(columnIndexValue) + (rowIndex + 1);
        xml += strings ? sharedCellXml(reference, cell, strings) : cellXml(reference, cell);
      });
      xml += "</row>";
    });
    xml += "</sheetData>";
    if (sheet.protect) {
      xml += '<sheetProtection sheet="1" objects="1" scenarios="1" formatColumns="1" formatRows="1" ' +
        'insertColumns="1" insertRows="1" deleteColumns="1" deleteRows="1" sort="1" autoFilter="1"/>';
    }
    if (sheet.listValidations && sheet.listValidations.length) {
      xml += '<dataValidations count="' + sheet.listValidations.length + '">' +
        sheet.listValidations.map(function (validation) {
          return '<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorTitle="' +
            escapeXml(validation.errorTitle || "Choose from the list") + '" error="' +
            escapeXml(validation.error || "Choose a value from the list.") + '" sqref="' + validation.ref + '">' +
            '<formula1>"' + escapeXml(validation.values.join(",")) + '"</formula1></dataValidation>';
        }).join("") + "</dataValidations>";
    }
    xml += '<pageMargins left="0.5" right="0.5" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>';
    xml += '<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>';
    xml += "</worksheet>";
    return xml;
  }

  function workbookFiles(spec, options) {
    const useShared = Boolean(options && options.sharedStrings);
    const strings = useShared ? [] : null;
    const sheetFiles = spec.sheets.map(function (sheet, index) {
      return { name: "xl/worksheets/sheet" + (index + 1) + ".xml", data: utf8(sheetXml(sheet, strings)) };
    });
    const files = [];
    files.push({
      name: "[Content_Types].xml",
      data: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        spec.sheets.map(function (_, index) {
          return '<Override PartName="/xl/worksheets/sheet' + (index + 1) +
            '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
        }).join("") +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        (useShared ? '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>' : "") +
        "</Types>")
    });
    files.push({
      name: "_rels/.rels",
      data: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        "</Relationships>")
    });
    files.push({
      name: "xl/workbook.xml",
      data: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        "<bookViews><workbookView activeTab=\"0\"/></bookViews><sheets>" +
        spec.sheets.map(function (sheet, index) {
          return '<sheet name="' + escapeXml(sheet.name) + '" sheetId="' + (index + 1) + '" r:id="rId' + (index + 1) + '"/>';
        }).join("") + "</sheets></workbook>")
    });
    files.push({
      name: "xl/_rels/workbook.xml.rels",
      data: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        spec.sheets.map(function (_, index) {
          return '<Relationship Id="rId' + (index + 1) +
            '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' +
            (index + 1) + '.xml"/>';
        }).join("") +
        '<Relationship Id="rId' + (spec.sheets.length + 1) +
        '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
        (useShared ? '<Relationship Id="rId' + (spec.sheets.length + 2) +
          '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>' : "") +
        "</Relationships>")
    });
    files.push({ name: "xl/styles.xml", data: utf8(STYLES_XML) });
    sheetFiles.forEach(function (file) { files.push(file); });
    if (useShared) {
      files.push({
        name: "xl/sharedStrings.xml",
        data: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="' + strings.length +
          '" uniqueCount="' + strings.length + '">' + strings.map(function (value) {
            return '<si><t xml:space="preserve">' + escapeXml(value) + "</t></si>";
          }).join("") + "</sst>")
      });
    }
    return files;
  }

  function buildWorkbook(spec) {
    return writeZip(workbookFiles(spec).map(function (file) { return { name: file.name, data: file.data }; }));
  }

  // ---------- Workbook reading ----------
  function resolvePath(base, target) {
    if (target.startsWith("/")) return target.slice(1);
    const parts = base.split("/").slice(0, -1).concat(target.split("/"));
    const resolved = [];
    parts.forEach(function (part) {
      if (part === "..") resolved.pop();
      else if (part && part !== ".") resolved.push(part);
    });
    return resolved.join("/");
  }

  function excelSerialToIso(serial, date1904) {
    const days = Number(serial);
    if (!Number.isFinite(days)) return null;
    const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
    const date = new Date(epoch + Math.round(days) * 86400000);
    return date.toISOString().slice(0, 10);
  }

  function plainNumberText(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return String(value);
    // Round away binary noise such as 0.30000000000000004, then avoid exponent notation.
    const rounded = Number(number.toPrecision(15));
    let text = String(rounded);
    if (/e/i.test(text)) text = rounded.toFixed(10).replace(/\.?0+$/, "");
    return text;
  }

  async function readWorkbook(bytes, options) {
    const zip = await readZip(bytes);
    if (!zip.has("xl/workbook.xml")) throw new Error("This file is not a valid .xlsx workbook.");
    const workbookXml = await zip.text("xl/workbook.xml");
    const date1904 = /<workbookPr[^>]*\sdate1904="(1|true)"/.test(workbookXml);
    const relsXml = (await zip.text("xl/_rels/workbook.xml.rels")) || "";
    const relationships = {};
    (relsXml.match(/<Relationship\b[^>]*>/g) || []).forEach(function (tag) {
      relationships[attribute(tag, "Id")] = { target: attribute(tag, "Target"), type: attribute(tag, "Type") || "" };
    });
    const sheets = (workbookXml.match(/<sheet\b[^>]*>/g) || []).map(function (tag) {
      const relationship = relationships[attribute(tag, "r:id")];
      return {
        name: attribute(tag, "name"),
        path: relationship ? resolvePath("xl/workbook.xml", relationship.target) : null
      };
    });
    const wanted = options && options.sheetName;
    const sheet = wanted ? sheets.find(function (entry) { return entry.name === wanted; }) : sheets[0];
    if (!sheet || !sheet.path || !zip.has(sheet.path)) {
      throw new Error(wanted ? "The workbook has no \"" + wanted + "\" worksheet." : "The workbook has no worksheets.");
    }
    let sharedStrings = [];
    const sharedRelationship = Object.keys(relationships).map(function (key) { return relationships[key]; })
      .find(function (relationship) { return /sharedStrings$/.test(relationship.type); });
    const sharedPath = sharedRelationship ? resolvePath("xl/workbook.xml", sharedRelationship.target) : "xl/sharedStrings.xml";
    if (zip.has(sharedPath)) {
      const sharedXml = await zip.text(sharedPath);
      sharedStrings = (sharedXml.match(/<si\b[^>]*>[\s\S]*?<\/si>|<si\b[^>]*\/>/g) || []).map(textRuns);
    }
    const sheetText = await zip.text(sheet.path);
    const dateCells = new Set((options && options.dateCells) || []);
    const rows = [];
    const rowPattern = /<row\b([^>]*)>([\s\S]*?)<\/row>|<row\b([^>]*)\/>/g;
    let rowMatch;
    let nextRow = 1;
    while ((rowMatch = rowPattern.exec(sheetText))) {
      const rowAttributes = rowMatch[1] || rowMatch[3] || "";
      const rowNumber = Number(attribute("<row " + rowAttributes + ">", "r")) || nextRow;
      nextRow = rowNumber + 1;
      const values = [];
      const cellPattern = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      let cellMatch;
      let nextColumn = 0;
      while ((cellMatch = cellPattern.exec(rowMatch[2] || ""))) {
        const tag = "<c " + cellMatch[1] + ">";
        const body = cellMatch[2] || "";
        const reference = attribute(tag, "r");
        const column = reference ? columnIndex(reference) : nextColumn;
        nextColumn = column + 1;
        const type = attribute(tag, "t");
        const valueMatch = /<v>([\s\S]*?)<\/v>/.exec(body);
        const raw = valueMatch ? unescapeXml(valueMatch[1]) : null;
        let value = "";
        if (type === "s") value = raw === null ? "" : (sharedStrings[Number(raw)] ?? "");
        else if (type === "inlineStr") value = textRuns(body);
        else if (type === "str" || type === "e") value = raw ?? "";
        else if (type === "b") value = raw === "1" ? "TRUE" : raw === "0" ? "FALSE" : "";
        else if (raw !== null) {
          const cellKey = rowNumber + ":" + column;
          value = dateCells.has(cellKey) ? (excelSerialToIso(raw, date1904) || raw) : plainNumberText(raw);
        }
        values[column] = value;
      }
      for (let index = 0; index < values.length; index += 1) if (values[index] === undefined) values[index] = "";
      rows[rowNumber - 1] = values;
    }
    for (let index = 0; index < rows.length; index += 1) if (rows[index] === undefined) rows[index] = [];
    return { sheetName: sheet.name, sheetNames: sheets.map(function (entry) { return entry.name; }), rows: rows };
  }

  function looksLikeZip(bytes) {
    const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    return view.length > 4 && view[0] === 0x50 && view[1] === 0x4b && view[2] === 0x03 && view[3] === 0x04;
  }

  const api = Object.freeze({
    styles: STYLE_INDEX,
    buildWorkbook: buildWorkbook,
    workbookFiles: workbookFiles,
    writeZip: writeZip,
    writeZipDeflated: writeZipDeflated,
    readZip: readZip,
    readWorkbook: readWorkbook,
    looksLikeZip: looksLikeZip,
    columnLetter: columnLetter,
    crc32: crc32
  });
  root.BidWise = root.BidWise || {};
  root.BidWise.xlsx = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
