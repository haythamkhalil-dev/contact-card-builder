// =============================================================================
//  Contact Card Builder — tests
//  ---------------------------------------------------------------------------
//  Open tests.html in a browser to run these. No toolchain: a tiny runner
//  below, then the tests, which call the app through window.ContactCard.
//
//  To add a test: pick a group (or start one with `group("...")`), then
//    test("what it checks", function () { assertEqual(actual, expected); });
//  A test may be async. One that reads the app's own files needs a server, so
//  write serverTest(...) instead: opened from disk, it's shown as skipped.
//  To run those too: python3 -m http.server 8010, then
//  http://localhost:8010/tests.html
// =============================================================================

(async function () {
  "use strict";

  var ON_SERVER = /^https?:$/.test(location.protocol);

  // The files on the server are tested, not the copy that sw.js made of them.
  if (navigator.serviceWorker && navigator.serviceWorker.controller) {
    var installed = await navigator.serviceWorker.getRegistration();
    if (installed) await installed.unregister();
    location.reload();
    return;
  }

  var CC = window.ContactCard;
  var groups = [];

  // ---------------------------------------------------------------------------
  // 1. A tiny test runner.
  // ---------------------------------------------------------------------------

  function group(name) {
    groups.push({ name: name, tests: [] });
  }

  function test(name, fn) {
    groups[groups.length - 1].tests.push({ name: name, fn: fn });
  }

  // A test that needs a web server: browsers don't let a page read files, or
  // install a service worker, when it was opened from disk.
  function serverTest(name, fn) {
    groups[groups.length - 1].tests.push({ name: name, fn: fn, needsServer: true });
  }

  // Values are compared as JSON, so arrays and objects work too, and hidden
  // characters (like the vCard's \r\n line endings) show up in a failure.
  function assertEqual(actual, expected, note) {
    var a = JSON.stringify(actual);
    var e = JSON.stringify(expected);
    if (a !== e) {
      throw new Error((note ? note + "\n" : "") + "expected: " + e + "\n  actual: " + a);
    }
  }

  function assertTrue(value, note) { assertEqual(value, true, note); }
  function assertFalse(value, note) { assertEqual(value, false, note); }

  // ---------------------------------------------------------------------------
  // 2. Sample data, shaped like readForm() returns it.
  // ---------------------------------------------------------------------------

  function sampleCard(overrides) {
    var data = {
      displayName: "Robin Doe",
      givenName: "Robin",
      familyName: "Doe",
      title: "Product Designer",
      company: "Maple & Moss Studio",
      phones: [
        { label: "Mobile", number: "+1 555 0188" },
        { label: "Work", number: "+1 555 0123" },
      ],
      email: "robin.doe@example.com",
      links: ["robindoe.com"],
      linksInVCard: true,
      accent: "#732da0",
      size: "us",
      sheet: false,
      back: "none",
    };
    Object.keys(overrides || {}).forEach(function (key) { data[key] = overrides[key]; });
    return data;
  }

  // Lay a card out the way the app does: vCard -> QR -> layout.
  // `side` is "front" (the default) or "back".
  function layout(data, lang, side) {
    var qr = CC.buildQrModel(CC.buildVCard(data));
    return CC.layoutCard(data, lang || "en", qr, side);
  }

  // ---------------------------------------------------------------------------
  // 3. The tests.
  // ---------------------------------------------------------------------------

  group("escapeVCard — special characters in vCard values");

  test("plain text is unchanged", function () {
    assertEqual(CC.escapeVCard("Robin Doe"), "Robin Doe");
  });
  test("a comma is escaped", function () {
    assertEqual(CC.escapeVCard("Doe, Robin"), "Doe\\, Robin");
  });
  test("a semicolon is escaped", function () {
    assertEqual(CC.escapeVCard("R&D; Design"), "R&D\\; Design");
  });
  test("a backslash is escaped", function () {
    assertEqual(CC.escapeVCard("a\\b"), "a\\\\b");
  });
  test("a newline becomes \\n", function () {
    assertEqual(CC.escapeVCard("line one\nline two"), "line one\\nline two");
  });
  test("backslashes are escaped first, so escapes aren't doubled", function () {
    assertEqual(CC.escapeVCard("a\\,b"), "a\\\\\\,b");
  });
  test("Arabic text is unchanged", function () {
    assertEqual(CC.escapeVCard("روبن دو"), "روبن دو");
  });
  test("a number becomes text", function () {
    assertEqual(CC.escapeVCard(42), "42");
  });

  group("normalizeUrl — links open as real web addresses");

  test("adds https:// to a bare domain", function () {
    assertEqual(CC.normalizeUrl("robindoe.com"), "https://robindoe.com");
  });
  test("adds https:// to a domain with a path", function () {
    assertEqual(CC.normalizeUrl("linkedin.com/in/robindoe"), "https://linkedin.com/in/robindoe");
  });
  test("keeps https://", function () {
    assertEqual(CC.normalizeUrl("https://robindoe.com"), "https://robindoe.com");
  });
  test("keeps http://", function () {
    assertEqual(CC.normalizeUrl("http://robindoe.com"), "http://robindoe.com");
  });
  test("keeps an uppercase scheme", function () {
    assertEqual(CC.normalizeUrl("HTTPS://ROBINDOE.COM"), "HTTPS://ROBINDOE.COM");
  });

  group("containsArabic — picks the Arabic font");

  test("Latin text: no", function () {
    assertFalse(CC.containsArabic("Robin Doe"));
  });
  test("empty text: no", function () {
    assertFalse(CC.containsArabic(""));
  });
  test("a phone number: no", function () {
    assertFalse(CC.containsArabic("+1 555 0188"));
  });
  test("Arabic text: yes", function () {
    assertTrue(CC.containsArabic("روبن دو"));
  });
  test("Latin with one Arabic word: yes", function () {
    assertTrue(CC.containsArabic("Robin روبن"));
  });
  test("Arabic-Indic digits: yes", function () {
    assertTrue(CC.containsArabic("٠١٢٣"));
  });
  test("Arabic Supplement letters (U+0750 block): yes", function () {
    assertTrue(CC.containsArabic("ݐ"));
  });
  test("presentation forms, as printed in the PDF (U+FB50 and U+FE70 blocks): yes", function () {
    assertTrue(CC.containsArabic("ﭐ"));
    assertTrue(CC.containsArabic("ﻻ"));
  });

  group("buildVCard — the .vcf text, also what the QR holds");

  test("a full card, line by line", function () {
    assertEqual(CC.buildVCard(sampleCard()), [
      "BEGIN:VCARD",
      "VERSION:3.0",
      "N:Doe;Robin;;;",
      "FN:Robin Doe",
      "TITLE:Product Designer",
      "ORG:Maple & Moss Studio",
      "TEL;type=CELL:+1 555 0188",
      "TEL;type=CELL:+1 555 0123",
      "EMAIL;type=INTERNET:robin.doe@example.com",
      "URL:https://robindoe.com",
      "END:VCARD",
      "",
    ].join("\r\n"));
  });
  test("name only: empty fields are left out", function () {
    var data = sampleCard({ displayName: "Robin", givenName: "Robin", familyName: "",
                            title: "", company: "", phones: [], email: "", links: [] });
    assertEqual(CC.buildVCard(data),
      "BEGIN:VCARD\r\nVERSION:3.0\r\nN:;Robin;;;\r\nFN:Robin\r\nEND:VCARD\r\n");
  });
  test("every line ends with \\r\\n, including the last", function () {
    var text = CC.buildVCard(sampleCard());
    assertEqual(text.replace(/\r\n/g, "").indexOf("\n"), -1, "a bare \\n was found");
    assertEqual(text.slice(-2), "\r\n");
  });
  test("phone labels stay off the TEL lines (plain TEL for max compatibility)", function () {
    var text = CC.buildVCard(sampleCard());
    assertEqual(text.indexOf("Mobile"), -1);
    assertEqual(text.indexOf("Work"), -1);
  });
  test("a semicolon in the company stays part of the name", function () {
    var text = CC.buildVCard(sampleCard({ company: "Maple; Moss" }));
    assertTrue(text.indexOf("\r\nORG:Maple\\; Moss\r\n") !== -1);
  });
  test("a comma in the name is escaped in N and FN", function () {
    var data = sampleCard({ displayName: "Robin Doe, PhD", givenName: "Robin Doe,", familyName: "PhD" });
    var text = CC.buildVCard(data);
    assertTrue(text.indexOf("\r\nN:PhD;Robin Doe\\,;;;\r\n") !== -1, "N line");
    assertTrue(text.indexOf("\r\nFN:Robin Doe\\, PhD\r\n") !== -1, "FN line");
  });
  test("links get https:// in the vCard", function () {
    var text = CC.buildVCard(sampleCard({ links: ["robindoe.com", "http://old.example.com"] }));
    assertTrue(text.indexOf("\r\nURL:https://robindoe.com\r\n") !== -1);
    assertTrue(text.indexOf("\r\nURL:http://old.example.com\r\n") !== -1);
  });
  test("links in QR unticked: no URL lines", function () {
    var text = CC.buildVCard(sampleCard({ linksInVCard: false }));
    assertEqual(text.indexOf("URL:"), -1);
  });
  test("Arabic name and title pass through as they are", function () {
    var data = sampleCard({ displayName: "روبن دو", givenName: "روبن", familyName: "دو",
                            title: "مصمم منتجات" });
    var text = CC.buildVCard(data);
    assertTrue(text.indexOf("\r\nN:دو;روبن;;;\r\n") !== -1, "N line");
    assertTrue(text.indexOf("\r\nTITLE:مصمم منتجات\r\n") !== -1, "TITLE line");
  });

  group("layoutCard + qrScanCheck — the card fits and the QR scans");

  test("the sample card fits, US and EU, English and Arabic", function () {
    ["us", "eu"].forEach(function (size) {
      ["en", "ar"].forEach(function (lang) {
        assertTrue(layout(sampleCard({ size: size }), lang).fits, size + " / " + lang);
      });
    });
  });
  test("the sample card's QR scans, US and EU", function () {
    ["us", "eu"].forEach(function (size) {
      assertEqual(CC.qrScanCheck(layout(sampleCard({ size: size }))), "ok", size);
    });
  });
  test("the card is exactly card-sized, in points", function () {
    var us = layout(sampleCard({ size: "us" }));
    var eu = layout(sampleCard({ size: "eu" }));
    assertEqual([us.w, us.h], [252, 144], "US 3.5 x 2 in");
    assertEqual([eu.w, eu.h], [240.945, 155.906], "EU 85 x 55 mm");
  });
  test("the accent bar is 8 pt wide, on the edge, and 10 pt clear of the text", function () {
    ["us", "eu"].forEach(function (size) {
      ["en", "ar"].forEach(function (lang) {
        var card = layout(sampleCard({ size: size }), lang);
        var bar = card.ops.filter(function (op) { return op.type === "rect"; })[0];
        var where = size + " / " + lang;
        assertEqual([bar.w, bar.h, bar.y], [8, card.h, 0], where + ": size");
        assertEqual(bar.x, lang === "ar" ? card.w - 8 : 0, where + ": on the edge");
        card.ops.forEach(function (op) {
          if (op.type !== "text" || op.align === "center") return;
          var gap = lang === "ar" ? bar.x - op.x : op.x - (bar.x + bar.w);
          assertTrue(gap >= 10, where + ": " + op.text + " is " + gap + " pt from the bar");
        });
      });
    });
  });
  test("too many lines: doesn't fit", function () {
    var phones = [];
    for (var i = 0; i < 9; i++) phones.push({ label: "Mobile", number: "+1 555 010" + i });
    assertFalse(layout(sampleCard({ phones: phones })).fits);
  });
  test("a very long email runs into the QR: doesn't fit", function () {
    var email = "robin.doe.product.design.department@maple-and-moss-studio.example.com";
    assertFalse(layout(sampleCard({ email: email })).fits);
  });
  // Five links make a dense QR; a long email beside them keeps the QR at
  // its smallest size (see "The front's QR" below).
  var manyLinks = ["robindoe.com", "linkedin.com/in/robindoe", "github.com/robindoe",
                   "instagram.com/robindoe", "behance.net/robindoe"];
  var longEmail = "robin.doe@maple-and-moss-studio.com";
  test("many links beside a long email: too dense to scan", function () {
    assertEqual(CC.qrScanCheck(layout(sampleCard({ links: manyLinks, email: longEmail }))), "dense");
  });
  test("the same links, unticked from the QR: scans again", function () {
    var data = sampleCard({ links: manyLinks, email: longEmail, linksInVCard: false });
    assertEqual(CC.qrScanCheck(layout(data)), "ok");
  });
  test("the same links with a short email: the QR grows, and scans", function () {
    assertEqual(CC.qrScanCheck(layout(sampleCard({ links: manyLinks }))), "ok");
  });
  test("no QR at all (data too big): too-big", function () {
    assertEqual(CC.qrScanCheck(CC.layoutCard(sampleCard(), "en", null)), "too-big");
  });

  group("The front's QR, name and phone column");

  // The front's QR drawing operation.
  function frontQr(card) {
    return card.ops.filter(function (op) { return op.type === "qr"; })[0];
  }
  // Width of a text drawing operation in points, from jsPDF's font metrics.
  var metrics = new window.jspdf.jsPDF({ unit: "pt" });
  function textWidth(op) {
    metrics.setFont(op.font.family, op.font.style);
    return metrics.getStringUnitWidth(op.text) * op.size;
  }
  // `count` phones, all labelled "Mobile".
  function phoneLines(count) {
    var phones = [];
    for (var i = 0; i < count; i++) phones.push({ label: "Mobile", number: "+1 555 010" + i });
    return phones;
  }

  test("with room, the QR fills the height between the margins", function () {
    ["us", "eu"].forEach(function (size) {
      ["en", "ar"].forEach(function (lang) {
        var card = layout(sampleCard({ size: size }), lang);
        var op = frontQr(card);
        assertEqual(Math.round(op.y * 1000), 14000, size + " / " + lang + ": top margin");
        assertEqual(Math.round((op.y + op.size + 9) * 1000), Math.round((card.h - 14) * 1000),
                    size + " / " + lang + ": caption on the bottom margin");
      });
    });
  });
  test("a long line makes the QR smaller, and the text keeps 10 pt clear of it", function () {
    ["en", "ar"].forEach(function (lang) {
      var card = layout(sampleCard({ email: "robin.doe@maplemoss-studio.com" }), lang);
      var op = frontQr(card);
      assertTrue(op.size < card.h - 2 * 14 - 9, lang + ": smaller than the biggest");
      assertTrue(op.size > card.h * 0.62, lang + ": bigger than the smallest");
      card.ops.forEach(function (t) {
        if (t.type !== "text" || t.align === "center") return;
        var gap = lang === "ar" ? (t.x - textWidth(t)) - (op.x + op.size) : op.x - (t.x + textWidth(t));
        assertTrue(gap >= 10 - 0.001, lang + ": " + t.text + " is " + gap + " pt from the QR");
      });
    });
  });
  test("the QR is never smaller than it used to be (62% of the card's height)", function () {
    ["us", "eu"].forEach(function (size) {
      var card = layout(sampleCard({ size: size, email: longEmail }));
      assertEqual(frontQr(card).size, card.h * 0.62, size);
    });
  });
  test("the name is 16 pt with room, and steps down (not below 13 pt) on a crowded card", function () {
    var crowded = layout(sampleCard({ phones: phoneLines(5), links: ["robindoe.com"] }));
    var name = textSizes(crowded)["Robin Doe"];
    assertTrue(name < 16 && name >= 13, "crowded: " + name);
    assertTrue(crowded.fits, "and it fits");
  });
  test("cards with as many contact lines as before still fit", function () {
    // The most lines that fit with the name at 13 pt (title and company shown).
    [["us", "en", 7], ["us", "ar", 6], ["eu", "en", 8], ["eu", "ar", 8]].forEach(function (c) {
      var data = sampleCard({ size: c[0], phones: phoneLines(c[2]), email: "", links: [] });
      assertTrue(layout(data, c[1]).fits, c[0] + " / " + c[1] + ": " + c[2] + " lines");
    });
  });
  test("a long name still shrinks to fit beside the QR", function () {
    var card = layout(sampleCard({ displayName: "Maximiliana Montgomery-Featherstonehaugh" }));
    var name = card.ops.filter(function (op) { return op.text === "Maximiliana Montgomery-Featherstonehaugh"; })[0];
    assertTrue(name.size < 13, "shrunk: " + name.size);
  });
  test("phone numbers line up in one column, English and Arabic", function () {
    ["en", "ar"].forEach(function (lang) {
      var data = sampleCard({ phones: [{ label: "WhatsApp", number: "+1 555 0188" },
                                       { label: "Home", number: "+1 555 0123" }] });
      var card = layout(data, lang);
      var xs = card.ops.filter(function (op) { return /^\+1 555/.test(op.text); })
                       .map(function (op) { return op.x; });
      assertEqual(xs.length, 2, lang);
      assertEqual(xs[0], xs[1], lang + ": same x");
    });
  });
  test("a number too long for the column follows its own label instead", function () {
    var long = "+1 555 0123 4567 8901 23456";
    var data = sampleCard({ company: "", email: "", links: [],
                            phones: [{ label: "WhatsApp", number: "+1 555 0188" },
                                     { label: "Home", number: long }] });
    var card = layout(data);
    var x = function (str) { return card.ops.filter(function (op) { return op.text === str; })[0].x; };
    assertTrue(x(long) < x("+1 555 0188"), "closer to its label");
    assertTrue(card.fits, "and it fits");
  });

  group("The back of the card (one-card PDF only)");

  // The layout's single QR code drawing operation.
  function qrOp(card) {
    return card.ops.filter(function (op) { return op.type === "qr"; })[0];
  }
  function barOp(card) {
    return card.ops.filter(function (op) { return op.type === "rect"; })[0];
  }

  test("no side given means the front, exactly as before", function () {
    var data = sampleCard();
    var qr = CC.buildQrModel(CC.buildVCard(data));
    assertEqual(CC.layoutCard(data, "en", qr, "front"), CC.layoutCard(data, "en", qr));
  });
  test("a back only with one card per page and the QR option", function () {
    assertFalse(CC.hasBack(sampleCard({ back: "none" })), "blank back");
    assertTrue(CC.hasBack(sampleCard({ back: "qr" })), "QR back, one card");
    assertFalse(CC.hasBack(sampleCard({ back: "qr", sheet: true })), "QR back, full sheet");
    assertFalse(CC.hasBack(sampleCard()), "no back setting at all");
  });
  test("the PDF has 1 page, or 2 with a back", function () {
    var data = sampleCard();
    var qr = CC.buildQrModel(CC.buildVCard(data));
    assertEqual(CC.buildPdf(sampleCard({ back: "none" }), qr).getNumberOfPages(), 1, "blank back");
    assertEqual(CC.buildPdf(sampleCard({ back: "qr" }), qr).getNumberOfPages(), 2, "QR back");
    assertEqual(CC.buildPdf(sampleCard({ back: "qr", sheet: true }), qr).getNumberOfPages(), 1,
                "full sheet stays front-only");
  });
  test("both pages are card-sized", function () {
    ["us", "eu"].forEach(function (size) {
      var data = sampleCard({ size: size, back: "qr" });
      var doc = CC.buildPdf(data, CC.buildQrModel(CC.buildVCard(data)));
      var front = layout(data);
      [1, 2].forEach(function (page) {
        var box = doc.getPageInfo(page).pageContext.mediaBox;
        assertEqual([Math.round((box.topRightX - box.bottomLeftX) * 1000) / 1000,
                     Math.round((box.topRightY - box.bottomLeftY) * 1000) / 1000],
                    [front.w, front.h], size + " page " + page);
      });
    });
  });
  test("the back's QR is centered, inside the margins, and at least as big as the front's", function () {
    ["us", "eu"].forEach(function (size) {
      var data = sampleCard({ size: size });
      var back = layout(data, "en", "back");
      var op = qrOp(back);
      assertEqual(Math.round((op.x + op.size / 2) * 1000), Math.round(back.w / 2 * 1000), size + " centered");
      assertTrue(op.y >= 14 && op.y + op.size <= back.h - 14, size + " inside the margins");
      assertTrue(op.size >= qrOp(layout(data)).size, size + " as big as the front's");
      var crowded = sampleCard({ size: size, email: longEmail });
      assertTrue(qrOp(layout(crowded, "en", "back")).size > qrOp(layout(crowded)).size,
                 size + " bigger than a front with a long line");
    });
  });
  test("the back's accent bar is on the far edge from the front's", function () {
    var data = sampleCard();
    assertEqual(barOp(layout(data, "en")).x, 0, "English front: left");
    assertEqual(barOp(layout(data, "en", "back")).x, 244, "English back: right");
    assertEqual(barOp(layout(data, "ar")).x, 244, "Arabic front: right");
    assertEqual(barOp(layout(data, "ar", "back")).x, 0, "Arabic back: left");
  });
  test("the back always fits", function () {
    assertTrue(layout(sampleCard({ email: "a-very-long-address-that-would-not-fit@example.com" }),
                      "en", "back").fits);
  });
  test("a QR too dense for the front scans on the back", function () {
    var data = sampleCard({ links: manyLinks, email: longEmail });
    assertEqual(CC.qrScanCheck(layout(data)), "dense", "front");
    assertEqual(CC.qrScanCheck(layout(data, "en", "back")), "ok", "back");
  });

  group("The bilingual back: the card in the other language");

  // The text of every text operation on a card, in drawing order.
  function texts(card) {
    return card.ops.filter(function (op) { return op.type === "text"; })
                   .map(function (op) { return op.text; });
  }
  function bilingual(overrides) {
    var data = sampleCard({ back: "other", otherName: "روبن دو", otherTitle: "مصمم منتجات",
                            otherCompany: "استوديو القيقب والطحلب" });
    Object.keys(overrides || {}).forEach(function (key) { data[key] = overrides[key]; });
    return data;
  }

  test("known phone labels are translated, both ways, ignoring case", function () {
    assertEqual(CC.translatePhoneLabel("Mobile", "ar"), "موبايل");
    assertEqual(CC.translatePhoneLabel("whatsapp", "ar"), "واتساب");
    assertEqual(CC.translatePhoneLabel("Work", "ar"), "عمل");
    assertEqual(CC.translatePhoneLabel("موبايل", "en"), "Mobile");
    assertEqual(CC.translatePhoneLabel("تيليجرام", "en"), "Telegram");
  });
  test("common variants are understood (Cell, Office, جوال)", function () {
    assertEqual(CC.translatePhoneLabel("Cell", "ar"), "موبايل");
    assertEqual(CC.translatePhoneLabel("Office", "ar"), "عمل");
    assertEqual(CC.translatePhoneLabel("جوال", "en"), "Mobile");
  });
  test("a custom label becomes Phone / هاتف; an empty one stays empty", function () {
    assertEqual(CC.translatePhoneLabel("Fax", "ar"), "هاتف");
    assertEqual(CC.translatePhoneLabel("رقمي الخاص", "en"), "Phone");
    assertEqual(CC.translatePhoneLabel("", "ar"), "");
    assertEqual(CC.translatePhoneLabel("   ", "en"), "");
  });
  test("a custom label already in the back's language prints as typed", function () {
    assertEqual(CC.translatePhoneLabel("Fax", "en"), "Fax");
    assertEqual(CC.translatePhoneLabel("رقمي الخاص", "ar"), "رقمي الخاص");
  });
  test("it counts as a back, but never on a full sheet", function () {
    assertTrue(CC.hasBack(bilingual()));
    assertFalse(CC.hasBack(bilingual({ sheet: true })));
  });
  test("the front is unchanged by it", function () {
    var data = bilingual();
    var qr = CC.buildQrModel(CC.buildVCard(data));
    assertEqual(CC.layoutCard(data, "en", qr), CC.layoutCard(sampleCard(), "en", qr));
  });
  test("the front's vCard (the .vcf and QR .png downloads) is unchanged by it", function () {
    assertEqual(CC.buildVCard(bilingual()), CC.buildVCard(sampleCard()));
  });

  // A QR code's squares as text, one row per line, to compare two codes.
  function qrMatrix(qr) {
    var rows = [];
    for (var r = 0; r < qr.getModuleCount(); r++) {
      var row = "";
      for (var c = 0; c < qr.getModuleCount(); c++) row += qr.isDark(r, c) ? "#" : ".";
      rows.push(row);
    }
    return rows.join("\n");
  }

  test("the back's QR holds the back's name, title and company", function () {
    var data = bilingual();
    var expected = CC.buildVCard(sampleCard({ displayName: "روبن دو", givenName: "روبن", familyName: "دو",
      title: "مصمم منتجات", company: "استوديو القيقب والطحلب" }));
    assertEqual(qrMatrix(qrOp(layout(data, "en", "back")).qr), qrMatrix(CC.buildQrModel(expected)));
  });
  test("the front's QR still holds the front's details", function () {
    var data = bilingual();
    assertEqual(qrMatrix(qrOp(layout(data, "en")).qr), qrMatrix(CC.buildQrModel(CC.buildVCard(sampleCard()))));
  });
  test("an English back's QR is in English (Arabic front)", function () {
    var data = sampleCard({ displayName: "روبن دو", givenName: "روبن", familyName: "دو", title: "مصمم منتجات",
                            back: "other", otherName: "Robin Doe", otherTitle: "Product Designer" });
    var expected = CC.buildVCard(sampleCard());
    assertEqual(qrMatrix(qrOp(layout(data, "ar", "back")).qr), qrMatrix(CC.buildQrModel(expected)));
  });
  test("an English front gets an Arabic back: right-aligned, bar on the right", function () {
    var back = layout(bilingual(), "en", "back");
    assertEqual(texts(back), ["امسح لحفظ جهة الاتصال", "روبن دو", "مصمم منتجات",
      "استوديو القيقب والطحلب", "موبايل", "+1 555 0188", "عمل", "+1 555 0123",
      "robin.doe@example.com", "robindoe.com"]);
    assertEqual(barOp(back).x, 244, "bar on the right, the far edge from the front's");
    assertEqual(back.ops.filter(function (op) { return op.text === "روبن دو"; })[0].align, "right");
    assertTrue(back.fits);
  });
  test("an Arabic front gets an English back", function () {
    var data = sampleCard({ displayName: "روبن دو", title: "مصمم منتجات", company: "",
                            phones: [{ label: "واتساب", number: "+970500000000" }],
                            back: "other", otherName: "Robin Doe", otherTitle: "Product Designer" });
    var back = layout(data, "ar", "back");
    assertEqual(texts(back).slice(0, 5), ["Scan to save my contact", "Robin Doe", "Product Designer",
                                          "WhatsApp", "+970500000000"]);
    assertEqual(barOp(back).x, 0, "bar on the left");
  });
  test("empty back fields print the front's text", function () {
    var back = layout(bilingual({ otherTitle: "", otherCompany: "" }), "en", "back");
    assertEqual(texts(back).slice(1, 4), ["روبن دو", "Product Designer", "Maple & Moss Studio"]);
  });
  test("a back that doesn't fit says so", function () {
    var name = "روبن دو الطويل جدًا جدًا جدًا جدًا جدًا جدًا جدًا جدًا جدًا جدًا";
    assertFalse(layout(bilingual({ otherName: name }), "en", "back").fits);
  });
  test("the PDF has 2 pages", function () {
    var data = bilingual();
    assertEqual(CC.buildPdf(data, CC.buildQrModel(CC.buildVCard(data))).getNumberOfPages(), 2);
  });

  group("Card fonts — what the card can print");

  // Every text drawn on a card, with its font family.
  function textFonts(card) {
    return card.ops.filter(function (op) { return op.type === "text"; })
      .map(function (op) { return op.font.family + ": " + op.text; });
  }

  test("Latin text is drawn in Arimo, Arabic in Amiri", function () {
    var card = layout(sampleCard({ displayName: "روبن دو" }), "en");
    var fonts = textFonts(card);
    assertTrue(fonts.indexOf("Amiri: روبن دو") !== -1, "Arabic name");
    assertTrue(fonts.indexOf("Arimo: Product Designer") !== -1, "Latin title");
  });
  test("the sample card prints every character, in both languages and on the back", function () {
    ["en", "ar"].forEach(function (lang) {
      assertEqual(CC.missingGlyphs(layout(sampleCard(), lang).ops), [], lang + " front");
      var data = sampleCard({ back: "other", otherName: "روبن دو", otherTitle: "مصمم منتجات" });
      assertEqual(CC.missingGlyphs(layout(data, lang, "back").ops), [], lang + " back");
    });
  });
  test("accented Latin names print (Polish, Turkish, Czech, Romanian, Vietnamese)", function () {
    var data = sampleCard({ displayName: "Łukasz Żółć Şahin Dvořák", title: "Ștefan Nguyễn",
                            company: "Ağ Şirketi – “Œuvre” €" });
    assertEqual(CC.missingGlyphs(layout(data).ops), []);
  });
  // The size each text on a card is drawn at, by text.
  function textSizes(card) {
    var sizes = {};
    card.ops.forEach(function (op) { if (op.type === "text") sizes[op.text] = op.size; });
    return sizes;
  }

  test("Latin text keeps its sizes; the caption is 6.5 pt", function () {
    var sizes = textSizes(layout(sampleCard({ company: "" }), "en"));
    assertEqual(sizes["Robin Doe"], 16, "name");
    assertEqual(sizes["Product Designer"], 7.6, "title");
    assertEqual(sizes["Mobile"], 6.6, "phone label");
    assertEqual(sizes["robin.doe@example.com"], 7, "email");
    assertEqual(sizes["Scan to save my contact"], 6.5, "caption");
  });
  test("Arabic text is drawn 25% larger, except the name", function () {
    var data = sampleCard({ displayName: "روبن دو", title: "مصمم منتجات", company: "",
                            phones: [{ label: "جوال", number: "+1 555 0188" }] });
    var sizes = textSizes(layout(data, "ar"));
    assertEqual(sizes["روبن دو"], 16, "name keeps its size");
    assertEqual(sizes["مصمم منتجات"], 9.5, "title");
    assertEqual(sizes["جوال"], 8.25, "phone label");
    assertEqual(sizes["+1 555 0188"], 7, "the number stays Latin-sized");
    assertEqual(sizes["امسح لحفظ جهة الاتصال"], 8.13, "caption");
  });
  test("the large-QR back uses the same caption sizes", function () {
    assertEqual(textSizes(layout(sampleCard({ back: "qr" }), "en", "back"))["Scan to save my contact"], 6.5);
    assertEqual(textSizes(layout(sampleCard({ back: "qr" }), "ar", "back"))["امسح لحفظ جهة الاتصال"], 8.13);
  });
  test("letters the fonts don't have are listed once each", function () {
    var data = sampleCard({ displayName: "Иван Иванов", company: "北京" });
    assertEqual(CC.missingGlyphs(layout(data).ops), ["И", "в", "а", "н", "о", "北", "京"]);
  });

  group("File names");

  test("the timestamp is local time, zero-padded, with no colons", function () {
    assertEqual(CC.fileTimestamp(new Date(2026, 10, 4, 9, 2, 5)), "2026-11-04_09-02-05");
  });
  test("PDF names for one card and for a full sheet, in both languages", function () {
    var stamp = "2026-11-14_10-32-05";
    assertEqual(CC.pdfFileName({ size: "us", sheet: false }, "en", stamp),
                "card_US_EN_2026-11-14_10-32-05.pdf");
    assertEqual(CC.pdfFileName({ size: "eu", sheet: false }, "ar", stamp),
                "card_EU_AR_2026-11-14_10-32-05.pdf");
    assertEqual(CC.pdfFileName({ size: "us", sheet: true }, "en", stamp),
                "card-sheet_US-Letter_EN_2026-11-14_10-32-05.pdf");
    assertEqual(CC.pdfFileName({ size: "eu", sheet: true }, "ar", stamp),
                "card-sheet_EU-A4_AR_2026-11-14_10-32-05.pdf");
  });
  test("a one-card PDF with a back says 2-sided; a full sheet never does", function () {
    var stamp = "2026-11-14_10-32-05";
    assertEqual(CC.pdfFileName({ size: "us", sheet: false, back: "qr" }, "en", stamp),
                "card-2-sided_US_EN_2026-11-14_10-32-05.pdf");
    assertEqual(CC.pdfFileName({ size: "us", sheet: true, back: "qr" }, "en", stamp),
                "card-sheet_US-Letter_EN_2026-11-14_10-32-05.pdf");
  });
  test("a bilingual card names both languages, front first", function () {
    var stamp = "2026-11-14_10-32-05";
    assertEqual(CC.pdfFileName({ size: "us", sheet: false, back: "other" }, "en", stamp),
                "card-2-sided_US_EN-AR_2026-11-14_10-32-05.pdf");
    assertEqual(CC.pdfFileName({ size: "eu", sheet: false, back: "other" }, "ar", stamp),
                "card-2-sided_EU_AR-EN_2026-11-14_10-32-05.pdf");
    assertEqual(CC.pdfFileName({ size: "eu", sheet: true, back: "other" }, "ar", stamp),
                "card-sheet_EU-A4_AR_2026-11-14_10-32-05.pdf");
  });

  group("The files say nothing but the card");

  async function bytesOf(blob) { return new Uint8Array(await blob.arrayBuffer()); }
  function asText(bytes) { return new TextDecoder("latin1").decode(bytes); }
  function sampleQr() { return CC.buildQrModel(CC.buildVCard(sampleCard())); }

  test("the PDF doesn't name its program or the time it was made; the rest is unchanged", async function () {
    for (var overrides of [{}, { back: "other", otherName: "روبن دو" }, { sheet: true, size: "eu" }]) {
      var doc = CC.buildPdf(sampleCard(overrides), sampleQr());
      var before = asText(new Uint8Array(doc.output("arraybuffer")));
      var after = asText(await bytesOf(CC.pdfBlob(doc)));
      assertTrue(/\/Producer \(jsPDF/.test(before) && /\/CreationDate/.test(before), "jsPDF still writes both");
      assertFalse(/jsPDF|Producer|CreationDate|ModDate|D:20/.test(after), "nothing left");
      // Overwritten in place, so all positions in the file still fit.
      assertEqual(after.length, before.length, "same length");
      var blanked = before.replace(/\/(Producer|CreationDate) \([^()]*\)/g, function (entry) { return " ".repeat(entry.length); });
      assertTrue(after === blanked, "only these two entries changed");
    }
  });

  // Takes a PNG file apart: the names of its parts, and its unpacked pixels.
  async function openPng(bytes) {
    var names = [], packed = [], at = 8;
    var view = new DataView(bytes.buffer);
    while (at < bytes.length) {
      var length = view.getUint32(at);
      var name = asText(bytes.subarray(at + 4, at + 8));
      names.push(name);
      if (name === "IDAT") packed = bytes.slice(at + 8, at + 8 + length);
      at += 12 + length;
    }
    return { names: names, width: view.getUint32(16), height: view.getUint32(20), pixels: await unpack(packed) };
  }
  async function unpack(bytes) {
    return bytesOf(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"))).blob());
  }

  // From the least a QR code can hold to the most, so every size in between
  // has its pixels per square covered.
  function qrsOfAllSizes() {
    var name = { title: "", company: "", phones: [], email: "", links: [] };
    var links = ["robindoe.com", "github.com/robindoe", "linkedin.com/in/robindoe"];
    return [
      CC.buildQrModel("A"),
      CC.buildQrModel(CC.buildVCard(sampleCard(name))),
      sampleQr(),
      CC.buildQrModel(CC.buildVCard(sampleCard({ links: links }))),
      CC.buildQrModel("x".repeat(2331)),
    ];
  }

  test("the QR .png is 3000 x 3000 px with sharp, equal squares, however much is in the code", async function () {
    for (var qr of qrsOfAllSizes()) {
      var count = qr.getModuleCount();
      var blob = await CC.qrPng(qr);
      var png = await openPng(await bytesOf(blob));
      assertEqual(blob.type, "image/png");
      assertEqual([png.width, png.height], [3000, 3000], count + " squares");
      assertEqual(png.pixels.length, 376 * 3000);
      var dark = function (x, y) { return (png.pixels[y * 376 + 1 + (x >> 3)] >> (7 - (x & 7))) & 1; };

      // Every QR code has a dark corner square at the top left and top right,
      // and at the bottom left: they show where the code starts and ends.
      var start = 0, end = 3000;
      while (!dark(start, start)) start++;
      while (!dark(end - 1, start)) end--;
      var square = (end - start) / count;
      assertEqual(square % 1, 0, "a whole number of pixels per square");
      assertTrue(start >= 4 * square && 3000 - end >= 4 * square, "white border of 4 squares or more");
      assertTrue(Math.abs(start - (3000 - end)) <= 1, "in the middle");

      var wrong = 0;
      for (var y = 0; y < 3000; y++) {
        for (var x = 0; x < 3000; x++) {
          var r = Math.floor((y - start) / square), c = Math.floor((x - start) / square);
          var expected = r >= 0 && c >= 0 && r < count && c < count && qr.isDark(r, c);
          if (dark(x, y) !== (expected ? 1 : 0)) wrong++;
        }
      }
      assertEqual(wrong, 0, "wrong pixels with " + count + " squares");
    }
  });
  test("the QR .png says it prints at 300 dpi, and has nothing else in the file", async function () {
    var bytes = await bytesOf(await CC.qrPng(sampleQr()));
    var png = await openPng(bytes);
    assertEqual(png.names, ["IHDR", "PLTE", "pHYs", "IDAT", "IEND"]);
    var at = asText(bytes).indexOf("pHYs") + 4;
    var view = new DataView(bytes.buffer);
    assertEqual([view.getUint32(at), view.getUint32(at + 4), bytes[at + 8]], [11811, 11811, 1], "pixels per meter");
  });
  test("browsers can open the QR .png, also when it had to be made without packing", async function () {
    var packing = window.CompressionStream;
    try {
      for (var way of [packing, undefined]) {
        window.CompressionStream = way;
        var url = URL.createObjectURL(await CC.qrPng(sampleQr()));
        var image = new Image();
        image.src = url;
        await image.decode();
        assertEqual([image.naturalWidth, image.naturalHeight], [3000, 3000]);
        URL.revokeObjectURL(url);
      }
    } finally {
      window.CompressionStream = packing;
    }
  });
  test("bytes packed without compression come out the same, also in several blocks", async function () {
    for (var length of [1, 65535, 65536, 150000]) {
      var bytes = new Uint8Array(length).map(function (_, i) { return (i * 31 + (i >> 8)) & 255; });
      var out = await unpack(CC.zlibStored(bytes));
      assertEqual(out.length, length);
      assertTrue(out.every(function (byte, i) { return byte === bytes[i]; }), length + " bytes");
    }
  });

  group("Texts");

  test("English and Arabic have the same texts, and none is empty", function () {
    assertEqual(Object.keys(CC.I18N.ar).sort(), Object.keys(CC.I18N.en).sort());
    ["en", "ar"].forEach(function (lang) {
      Object.keys(CC.I18N[lang]).forEach(function (key) {
        assertTrue(CC.I18N[lang][key].length > 0, lang + "." + key);
      });
    });
  });

  group("Offline and installing");

  // FILES, VERSION and the functions used here are in sw.js. In this page it's
  // a plain script: the browser never installs it, so nothing in it starts.

  async function read(file) {
    var response = await fetch(file, { cache: "no-store" });
    if (!response.ok) throw new Error(file + ": " + response.status);
    return response;
  }
  async function readText(file) { return (await read(file)).text(); }

  async function until(what, check, seconds) {
    for (var i = 0; i < seconds * 33; i++) {
      if (check()) return;
      await new Promise(function (done) { setTimeout(done, 30); });
    }
    throw new Error("waited too long for: " + what);
  }

  // Opens a page in a frame and runs `use` with its window.
  async function inFrame(address, use) {
    var frame = document.createElement("iframe");
    frame.title = "The page under test";
    frame.src = address;
    var loaded = new Promise(function (done) { frame.onload = done; });
    document.body.appendChild(frame);
    try {
      await loaded;
      await use(frame.contentWindow);
    } finally {
      frame.remove();
    }
  }

  // Runs `use` and puts this browser's saved form and language back after it.
  async function keepingStorage(use) {
    var keys = ["ccb-form", "ccb-lang"];
    var before = keys.map(function (key) { return localStorage.getItem(key); });
    try {
      await use();
    } finally {
      keys.forEach(function (key, i) {
        if (before[i] === null) localStorage.removeItem(key);
        else localStorage.setItem(key, before[i]);
      });
    }
  }

  // Types into a field of the app, like a user does.
  function typeInto(app, id, value) {
    var field = app.document.getElementById(id);
    field.value = value;
    field.dispatchEvent(new app.Event("input", { bubbles: true }));
  }

  serverTest("the offline copy has every file the app needs, and no others", async function () {
    var page = new DOMParser().parseFromString(await readText("index.html"), "text/html");
    var needed = ["index.html"];
    page.querySelectorAll("script[src], link[href]").forEach(function (el) {
      needed.push(el.getAttribute("src") || el.getAttribute("href"));
    });
    for (var found of (await readText("style.css")).matchAll(/url\("([^"]+)"\)/g)) needed.push(found[1]);
    JSON.parse(await readText("manifest.webmanifest")).icons.forEach(function (icon) { needed.push(icon.src); });
    assertEqual(FILES.slice().sort(), Array.from(new Set(needed)).sort());
  });
  serverTest("the version in sw.js belongs to these files", async function () {
    var contents = await Promise.all(FILES.map(async function (file) { return (await read(file)).arrayBuffer(); }));
    var right = await fingerprint(contents);
    if (VERSION !== right) throw new Error('A file changed. In sw.js, write: const VERSION = "' + right + '";');
  });
  serverTest("only the app's own files are answered from the copy", function () {
    var at = function (address) { return fileFor(new URL(address, location.href).href); };
    assertEqual(["./", "./?from=home", "index.html", "lib/qrcode.js"].map(at),
                ["index.html", "index.html", "index.html", "lib/qrcode.js"]);
    assertEqual(["tests.html", "sw.js", "lib/", "nothing.js", "/elsewhere/app.js", "https://example.invalid/app.js"].map(at),
                [null, null, null, null, null, null]);
  });
  serverTest("old copies are removed, and those of the other sites stay", async function () {
    var names = ["contact-card-builder-old-test", "pdf-image-toolbox-test", "contact-card-test"];
    var left = async function () {
      var all = await caches.keys();
      return names.filter(function (name) { return all.includes(name); });
    };
    try {
      for (var name of names) await caches.open(name);
      assertEqual(await left(), names);
      await removeOld();
      assertEqual(await left(), ["pdf-image-toolbox-test", "contact-card-test"]);
    } finally {
      for (var made of names) await caches.delete(made);
    }
  });
  serverTest("the browser installs sw.js, and a page then gets the files from the copy", async function () {
    // Only for the docs folder, so that it doesn't take over this page.
    var registration = await navigator.serviceWorker.register("sw.js", { scope: "docs/" });
    try {
      var worker = registration.installing || registration.waiting || registration.active;
      // It downloads all the files, which takes a while on a slow connection.
      await until("the copy", function () { return ["activated", "redundant"].includes(worker.state); }, 60);
      assertEqual(worker.state, "activated");
      var copy = await caches.open(CACHE);
      assertEqual((await copy.keys()).map(function (request) { return fileFor(request.url); }).sort(),
                  FILES.slice().sort());

      // A mark in the copy shows where an answer came from.
      await copy.put("app.js", new Response("from the copy"));
      await inFrame("docs/screenshot.png", async function (page) {
        var get = async function (file) { return (await page.fetch(new URL(file, location.href))).text(); };
        assertEqual(await get("app.js"), "from the copy");
        assertTrue((await get("tests.html")).includes("<title>"), "tests.html comes from the server");
      });
    } finally {
      await registration.unregister();
      await caches.delete(CACHE);
    }
  });
  serverTest("the installed app has the app's name in both languages, and icons of the right size", async function () {
    var manifest = JSON.parse(await readText("manifest.webmanifest"));
    assertEqual([manifest.name, manifest.name_localized.ar.value], [CC.I18N.en.appTitle, CC.I18N.ar.appTitle]);
    for (var icon of manifest.icons) {
      var image = new Image();
      image.src = icon.src;
      await image.decode();
      assertEqual(image.naturalWidth + "x" + image.naturalHeight, icon.sizes, icon.src);
    }
  });
  serverTest("a new version is only offered while a reload loses nothing", async function () {
    await keepingStorage(async function () {
      localStorage.removeItem("ccb-form");
      await inFrame("index.html", function (app) {
        var safe = app.ContactCard.reloadIsSafe;
        assertTrue(safe(), "nothing typed");
        typeInto(app, "name", "Robin Doe");
        assertTrue(safe(), "typed and saved");

        // As when another tab saved its own form.
        localStorage.setItem("ccb-form", JSON.stringify({ name: "Someone Else" }));
        assertFalse(safe(), "typed, but another form is saved");

        // As when the browser blocks storage.
        localStorage.removeItem("ccb-form");
        app.Storage.prototype.setItem = function () { throw new Error("blocked"); };
        app.Storage.prototype.getItem = app.Storage.prototype.setItem;
        typeInto(app, "name", "Robin");
        assertFalse(safe(), "typed, storage blocked");
        typeInto(app, "name", "");
        assertTrue(safe(), "nothing typed, storage blocked");
      });
    });
  });

  group("Privacy and the security policy");

  var OWN_CODE = ["index.html", "style.css", "app.js", "offline.js", "sw.js", "manifest.webmanifest"];

  serverTest("no address of another site in the app's files", async function () {
    var found = [];
    for (var file of OWN_CODE) {
      // The name of the SVG format looks like an address, but nothing is loaded from it.
      var text = (await readText(file)).replace(/http:\/\/www\.w3\.org\/2000\/svg/g, "");
      (text.match(/(https?:|["'(])\/\/[a-z0-9-]+\.[a-z]+/gi) || []).forEach(function (url) { found.push(file + ": " + url); });
    }
    assertEqual(found, []);
  });
  serverTest("the security policy is strict, and nothing in the markup needs an exception", async function () {
    var page = new DOMParser().parseFromString(await readText("index.html"), "text/html");
    var policy = page.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
    assertTrue(policy.startsWith("default-src 'none';"), "nothing is allowed by default");
    assertTrue(policy.includes("connect-src 'none'"), "no connections");
    assertEqual(policy.match(/unsafe|https?:|data:|blob:|\*/g), null, "no exceptions");
    assertEqual(page.querySelectorAll("[style], style, script:not([src])").length, 0, "inline styles or scripts");
  });
  serverTest("the browser blocks requests to other sites, and nothing of the app", async function () {
    await keepingStorage(async function () {
      await inFrame("index.html", async function (app) {
        var blocked = [];
        app.document.addEventListener("securitypolicyviolation", function (event) {
          blocked.push(event.effectiveDirective);
        });
        typeInto(app, "name", "Robin Doe");
        app.document.getElementById("lang-toggle").click();
        app.document.getElementById("lang-toggle").click();
        await app.document.fonts.ready;
        assertEqual(blocked, [], "using the app");

        app.fetch("https://example.invalid/").catch(function () {});
        new app.Image().src = "https://example.invalid/pixel.png";
        await until("two blocked requests", function () { return blocked.length === 2; }, 5);
        assertEqual(blocked.sort(), ["connect-src", "img-src"]);
      });
    });
  });
  serverTest("the promise shows on a phone too", async function () {
    await inFrame("index.html", function (app) {   // the frame is 390 px wide
      var line = function (key) { return app.document.querySelector('[data-i18n="' + key + '"]').offsetHeight > 0; };
      assertEqual([line("tagline"), line("promise"), line("noTracking")], [false, true, true]);
    });
  });
  serverTest("a new card is purple, and a color that was saved earlier stays", async function () {
    var accentOf = function (app) {
      var chip = app.document.querySelector('input[name="accent-swatch"]:checked');
      var custom = app.document.getElementById("swatch-custom").classList.contains("is-active");
      return [app.ContactCard.readForm().accent, chip ? chip.value : null, custom];
    };
    await keepingStorage(async function () {
      localStorage.removeItem("ccb-form");
      await inFrame("index.html", function (app) {
        assertEqual(accentOf(app), ["#6a35c9", "#6a35c9", false], "new");
      });
      // The purple of version 1.0. It isn't a chip anymore, so it shows as a custom color.
      localStorage.setItem("ccb-form", JSON.stringify({ name: "Robin Doe", accent: "#732da0" }));
      await inFrame("index.html", function (app) {
        assertEqual(accentOf(app), ["#732da0", null, true], "saved");
        typeInto(app, "title", "Designer");
        assertEqual(JSON.parse(localStorage.getItem("ccb-form")).accent, "#732da0", "saved again");
      });
    });
  });
  serverTest("each color chip shows the color it stands for", async function () {
    await inFrame("index.html", function (app) {
      var chips = app.document.querySelectorAll('input[name="accent-swatch"]');
      assertEqual(chips.length, 8);
      chips.forEach(function (chip) {
        assertEqual(app.getComputedStyle(chip.parentNode).getPropertyValue("--swatch").trim(), chip.value);
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 4. Run everything and show the results.
  // ---------------------------------------------------------------------------

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  async function run() {
    var passed = 0, failed = 0, skipped = 0;
    var out = document.getElementById("results");

    for (var g of groups) {
      var section = el("section");
      section.appendChild(el("h2", null, g.name));
      var list = el("ul");
      section.appendChild(list);
      out.appendChild(section);
      for (var tc of g.tests) {
        var item = el("li");
        var mark = el("span", "mark", "…");
        item.appendChild(mark);
        item.appendChild(document.createTextNode(" " + tc.name));
        list.appendChild(item);
        if (tc.needsServer && !ON_SERVER) {
          skipped++;
          item.className = "skip";
          mark.textContent = "SKIP";
          continue;
        }
        try {
          await tc.fn();
          passed++;
          item.className = "pass";
          mark.textContent = "PASS";
        } catch (err) {
          failed++;
          item.className = "fail";
          mark.textContent = "FAIL";
          item.appendChild(el("pre", null, err && err.message ? err.message : String(err)));
          if (window.console) console.error("FAIL: " + tc.name, err);
        }
      }
    }

    var summary = document.getElementById("summary");
    summary.textContent = failed
      ? failed + " failed, " + passed + " passed"
      : "All " + passed + " tests passed";
    if (skipped) {
      summary.textContent += ". " + skipped + " skipped: they need a server (see the top of tests.js)";
    }
    summary.className = failed ? "fail" : "pass";
    document.title = (failed ? "✘ " : "✔ ") + "Contact Card Builder tests";
  }

  if (!CC) {
    document.getElementById("summary").textContent =
      "app.js didn't load (window.ContactCard is missing), so no tests ran.";
    document.getElementById("summary").className = "fail";
    return;
  }
  await run();
})();
