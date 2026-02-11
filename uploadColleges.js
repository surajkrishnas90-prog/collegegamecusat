const admin = require("firebase-admin");
const fs = require("fs");

// Load service account
const serviceAccount = require("./serviceKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

// Read JSON file
const data = JSON.parse(
  fs.readFileSync("colleges.json","utf8")
);

// Normalize helper
function normalize(txt){
  return txt
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g,"")
    .replace(/\s+/g," ")
    .trim();
}

async function upload(){

  let batch = db.batch();
  let count = 0;
  let total = 0;

  for(const c of data){

    const name = c.name.trim();

    const id = normalize(name).replace(/ /g,"");

    const ref = db
      .collection("colleges")
      .doc(id);

    batch.set(ref,{

      name: c.name,
      university: c.university,
      state: c.state,
      district: c.district,
      type: c.type,

      searchKey: normalize(name)

    });

    count++;
    total++;

    // Commit every 400 writes (safe limit)
    if(count === 400){

      await batch.commit();

      console.log("Uploaded:", total);

      batch = db.batch();
      count = 0;
    }
  }

  // Commit leftovers
  if(count > 0){
    await batch.commit();
    console.log("Uploaded:", total);
  }

  console.log("ALL DONE:", total);
}

upload();
