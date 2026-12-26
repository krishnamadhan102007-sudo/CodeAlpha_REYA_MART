require("dotenv").config();
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const connectDatabase = require("./config/database");
const Product = require("./models/Product");

// Downloads real photographs from Wikimedia Commons, retaining only images
// whose metadata identifies a reusable CC0, CC BY, CC BY-SA, or public-domain licence.
// It deliberately avoids treating fictional catalogue brands as real manufacturers.
const OUT = path.join(__dirname, "uploads", "products");
const CREDITS = path.join(__dirname, "PHOTO-CREDITS.csv");
const allowed = /(CC0|CC BY(-SA)?|Public domain|PD-)/i;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const csv = v => '"' + String(v ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ") + '"';

function searchName(product) {
  // Search using the complete brand + product name. Never fall back to a category.
  const cleanName = String(product.name || "")
    .replace(/\s+-\s+(?:Store Listing \d+|\d+GB|\d+TB|\d+GB\/\d+GB).*$/i, "")
    .replace(/\s+(?:\d+GB|\d+TB|\d+GB\/\d+GB)$/i, "");
  return `${product.brand || ""} ${cleanName}`.replace(/\s+/g, " ").trim();
}
function normalize(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}
function isSpecificMatch(product, candidate) {
  const wanted = normalize(`${product.brand || ""} ${product.name || ""}`);
  const found = normalize(`${candidate.title || ""} ${candidate.description || ""}`);
  const terms = wanted.split(" ").filter(t => t.length >= 3 && !["the", "and", "with", "for"].includes(t));
  // Require every meaningful product/brand term to occur in the Commons file
  // title or description. Ambiguous results are skipped, not substituted.
  return terms.length >= 2 && terms.every(term => found.includes(term));
}
async function commonsSearch(query) {
  const u = new URL("https://commons.wikimedia.org/w/api.php");
  u.search = new URLSearchParams({ action:"query", format:"json", generator:"search",
    gsrsearch:`filetype:bitmap ${query}`, gsrnamespace:"6", gsrlimit:"30",
    prop:"imageinfo", iiprop:"url|extmetadata", iiurlwidth:"1000" }).toString();
  const res = await fetch(u, {headers:{"User-Agent":"ReyaMartPhotoImporter/1.0 (local educational store project)"}});
  if (!res.ok) throw new Error(`Wikimedia API HTTP ${res.status}`);
  const data = await res.json();
  return Object.values(data.query?.pages || {}).map(p => {
    const info=p.imageinfo?.[0], meta=info?.extmetadata || {};
    const val=k => (meta[k]?.value || "").replace(/<[^>]*>/g, " ").replace(/\s+/g," ").trim();
    return {title:p.title, url:info?.thumburl || info?.url, original:info?.url,
      license:val("LicenseShortName"), licenseUrl:val("LicenseUrl"), artist:val("Artist"),
      description:val("ImageDescription"), credit:val("Credit")};
  }).filter(x => x.url && allowed.test(x.license) && /\.(jpe?g|png|webp)$/i.test(new URL(x.url).pathname));
}
async function download(url, dest) {
  const r=await fetch(url,{headers:{"User-Agent":"ReyaMartPhotoImporter/1.0"}});
  if(!r.ok) throw new Error(`Image HTTP ${r.status}`);
  const b=Buffer.from(await r.arrayBuffer());
  if(b.length < 8000) throw new Error("Image response too small");
  fs.writeFileSync(dest,b);
}
(async()=>{
  try {
    if(!process.env.MONGODB_URI) throw new Error("MONGODB_URI missing. Add it to .env first.");
    await connectDatabase(); fs.mkdirSync(OUT,{recursive:true});
    const products=await Product.find({active:true}).sort({sku:1});
    if(!products.length) throw new Error("No active products found. Run npm run seed first.");
    const credits=["SKU,Product,Image file,Commons file page,Photographer or credit,Licence,Licence URL"];
    let ok=0, failed=0;
    for(let i=0;i<products.length;i++) {
      const p=products[i];
      const exactQuery=searchName(p);
      let candidates=[];
      try { if(exactQuery.length>3) candidates=await commonsSearch(exactQuery); }
      catch(e) { console.log(`Search warning (${p.sku}): ${e.message}`); }
      const chosen=candidates.find(x=>isSpecificMatch(p,x));
      if(!chosen) {
        console.log(`SKIP ${p.sku} ${p.name}: no verified exact brand/product match; existing image is not replaced`);
        failed++;
        continue;
      }
      const ext=(new URL(chosen.url).pathname.match(/\.(jpe?g|png|webp)$/i)||[])[0] || ".jpg";
      const filename=`${p.sku}${ext.toLowerCase()}`;
      try {
        await download(chosen.url,path.join(OUT,filename));
        p.imageUrl=`/uploads/products/${filename}`; await p.save(); ok++;
        credits.push([p.sku,p.name,filename,`https://commons.wikimedia.org/wiki/${encodeURIComponent(chosen.title).replace(/%3A/g,":").replace(/%20/g,"_")}`,chosen.artist || chosen.credit,chosen.license,chosen.licenseUrl].map(csv).join(","));
        console.log(`OK ${p.sku} ${p.name}`);
      } catch(e) { console.log(`FAIL ${p.sku}: ${e.message}`); failed++; }
      await sleep(350);
    }
    fs.writeFileSync(CREDITS,credits.join("\n"),"utf8");
    console.log(`\nFinished. Downloaded: ${ok}; skipped/failed: ${failed}; total: ${products.length}`);
    console.log(`Attribution file: ${CREDITS}`);
    if(failed) console.log("Some products could not be matched. They keep their previous image.");
  } catch(e) { console.error("PHOTO IMPORT FAILED:",e.message); process.exitCode=1; }
  finally { await mongoose.disconnect(); }
})();
