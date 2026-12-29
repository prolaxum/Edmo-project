import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFPage,
  type PDFFont,
} from "pdf-lib";
import { consentText, totals } from "./content.ts";
import type { RecordSet } from "./planner.ts";
import { snapshot } from "./history.ts";

const ink = rgb(0.06, 0.16, 0.27),
  accent = rgb(0.01, 0.39, 0.42),
  muted = rgb(0.27, 0.36, 0.46),
  paper = rgb(1, 1, 1),
  tint = rgb(0.91, 0.96, 0.97);
const usd = (n: number) => "$" + n.toLocaleString("en-US");
const timestamp = (value: string) =>
  new Date(value).toISOString().slice(0, 16).replace("T", " ") + " UTC";

// One report per campaign. Never include another launch's audit trail.
export async function planPdf(state: RecordSet) {
  const s = snapshot(state);
  const b = s.brief;
  if (!b) throw Error("Save a brief before exporting.");
  const doc = await PDFDocument.create();
  doc.setTitle(b.title + " | Campaign plan");
  doc.setAuthor("Connected University");
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const printable = new Set(regular.getCharacterSet());
  const { selected, spend, registrations } = totals(s.options);
  const status = s.live
    ? "Simulated launch"
    : !s.assets.length
      ? "Proposed plan"
      : s.assets.every((a) => a.approved)
        ? "Ready for launch"
        : "In review";
  let page: PDFPage,
    y = 0;
  const draw = (
    value: string,
    x: number,
    base: number,
    size = 11,
    font = regular,
    color = ink,
  ) => {
    page.drawText(value, { x, y: base, font, size, color });
  };
  function newPage(section: string) {
    page = doc.addPage([612, 792]);
    page.drawRectangle({ x: 0, y: 728, width: 612, height: 64, color: ink });
    draw("EDMO 360", 42, 752, 15, bold, paper);
    draw("Connected University", 139, 752, 11, regular, paper);
    draw(
      status,
      570 - bold.widthOfTextAtSize(status, 11),
      752,
      11,
      bold,
      paper,
    );
    draw(section.toUpperCase(), 42, 696, 10, bold, accent);
    y = 660;
  }
  function room(points: number, section: string) {
    if (y - points < 47) newPage(section);
  }

  // Standard PDF fonts cover Western copy. Render other scripts using the
  // browser's fonts so a program name containing Unicode still exports.
  async function text(
    value: string,
    section: string,
    size = 11,
    font: PDFFont = regular,
    color = ink,
  ) {
    const clean = value.replace(/\s+/gu, " ").trim();
    const browserFont = [...clean].some(
      (c) => !printable.has(c.codePointAt(0)!),
    );
    const canvas = browserFont ? document.createElement("canvas") : null;
    if (canvas) {
      canvas.width = 1584;
      canvas.height = Math.ceil(5 * size);
    }
    const ctx = canvas?.getContext("2d");
    if (ctx) {
      ctx.scale(3, 3);
      ctx.font = (font === bold ? "bold " : "") + size + "px sans-serif";
      ctx.fillStyle = "#112c44";
    }
    const width = (word: string) =>
      ctx ? ctx.measureText(word).width : font.widthOfTextAtSize(word, size);
    async function line(value: string) {
      room(size + 5, section);
      if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillText(value, 0, size);
        const image = await doc.embedPng(canvas.toDataURL("image/png"));
        page.drawImage(image, {
          x: 42,
          y: y + size - canvas.height / 3,
          width: 528,
          height: canvas.height / 3,
        });
      } else draw(value, 42, y, size, font, color);
      y -= size + 5;
    }
    let pending = "";
    for (const word of clean.split(" ")) {
      const next = pending ? pending + " " + word : word;
      if (width(next) <= 526) {
        pending = next;
        continue;
      }
      if (pending) await line(pending);
      pending = "";
      for (const letter of word) {
        if (width(pending + letter) > 526) {
          await line(pending);
          pending = "";
        }
        pending += letter;
      }
    }
    if (pending) await line(pending);
  }
  newPage("Campaign plan");
  await text(b.title, "Campaign plan", 22, bold);
  y -= 6;
  await text(b.program + "   /   " + b.type, "Campaign plan", 12, bold, accent);
  await text(
    b.date + " at " + b.time + " ET · " + b.audience,
    "Campaign plan",
    11,
    regular,
    muted,
  );
  if (s.live)
    await text(
      "Launched " + timestamp(s.live),
      "Campaign plan",
      10,
      regular,
      muted,
    );
  y -= 12;
  room(80, "Campaign plan");
  page!.drawRectangle({
    x: 42,
    y: y - 63,
    width: 528,
    height: 68,
    color: tint,
  });
  const stats = [
    ["PLANNED SPEND", usd(spend)],
    ["BUDGET CAP", usd(b.budget)],
    ["FORECAST / GOAL", registrations + " / " + b.goal],
  ];
  stats.forEach(([label, value], i) => {
    draw(label, 55 + i * 173, y - 15, 9, bold, accent);
    draw(value, 55 + i * 173, y - 42, 16, bold);
  });
  y -= 96;
  draw("Channel mix", 42, y, 16, bold);
  y -= 30;
  const cols = [42, 235, 344, 447];
  ["Channel", "Budget", "Cost / reg.", "Registrations"].forEach((name, i) =>
    draw(name, cols[i], y, 10, bold, muted),
  );
  y -= 12;
  for (const channel of selected) {
    room(31, "Channel mix");
    page!.drawLine({
      start: { x: 42, y },
      end: { x: 570, y },
      color: tint,
      thickness: 1.5,
    });
    y -= 19;
    [
      channel.name,
      usd(channel.budget),
      usd(channel.cpr),
      String(Math.floor(channel.budget / channel.cpr)),
    ].forEach((v, i) => draw(v, cols[i], y, 11, i === 0 ? bold : regular));
    y -= 12;
  }
  y -= 12;
  await text(
    "Forecasts use fictional costs and round down per channel. No paid ads were sent.",
    "Channel mix",
    10,
    regular,
    muted,
  );
  y -= 18;
  for (const channel of selected) {
    room(54, "Targeting");
    await text(
      channel.name + " · " + channel.audience,
      "Targeting",
      10,
      bold,
      accent,
    );
    await text(channel.reason, "Targeting", 10);
    y -= 6;
  }
  if (s.assets.length) {
    newPage("Creative and registration");
    for (const asset of s.assets) {
      room(86, "Creative and registration");
      draw(
        asset.name +
          "  /  v" +
          asset.version +
          "  /  " +
          (asset.approved ? "Approved" : "Draft"),
        42,
        y,
        11,
        bold,
        accent,
      );
      y -= 21;
      await text(asset.headline, "Creative and registration", 13, bold);
      await text(asset.description, "Creative and registration", 11);
      if (asset.name === "Registration form")
        await text(
          "Full name · Email · " +
            (asset.consent ? "[ ] " + consentText : "Consent field missing"),
          "Registration form",
          10,
          regular,
          muted,
        );
      y -= 20;
    }
  }
  if (s.audit.length) {
    if (s.assets.length) newPage("Decision log");
    else {
      room(88, "Decision log");
      y -= 10;
      draw("Decision log", 42, y, 15, bold);
      y -= 28;
    }
    for (const entry of [...s.audit].reverse()) {
      room(48, "Decision log");
      draw(
        timestamp(entry.at) + "    /    " + entry.user,
        42,
        y,
        10,
        bold,
        accent,
      );
      y -= 16;
      await text(entry.action, "Decision log", 11);
      y -= 11;
    }
  }
  const pages = doc.getPages();
  pages.forEach((p, index) => {
    p.drawLine({
      start: { x: 42, y: 43 },
      end: { x: 570, y: 43 },
      color: tint,
      thickness: 1.5,
    });
    p.drawText("Connected University   /   Campaign simulation", {
      x: 42,
      y: 25,
      size: 9,
      font: regular,
      color: muted,
    });
    p.drawText(index + 1 + " / " + pages.length, {
      x: 536,
      y: 25,
      size: 9,
      font: bold,
      color: muted,
    });
  });
  return doc.save();
}
