




// ================= IMPORT =================

import { initializeApp } from
"https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut
} from
"https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js";

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  collection,
  getDocs,
  updateDoc,
  addDoc,
  serverTimestamp,
  query,
  orderBy,
  where,
  limit,
  startAt,
  endAt
} from
"https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";


// ================= CONFIG =================

const firebaseConfig = {
  apiKey: "AIzaSyDPz1-CBAGWEmtci-FVCetNFAx_R5aO6nc",
  authDomain: "collegegame.firebaseapp.com",
  projectId: "collegegame",
  storageBucket: "collegegame.appspot.com",
  messagingSenderId: "237681170796",
  appId: "1:237681170796:web:9ffba56c5c780d2d21bb49"
};

initializeApp(firebaseConfig);

const auth = getAuth();
const db = getFirestore();

const page = location.pathname.split("/").pop();

let currentUser = null;
let currentRole = "";

let allUsers = [];


// ================= AUTH =================

onAuthStateChanged(auth, async (user) => {

  currentUser = user;
  // Show admin name
const nameBox = document.getElementById("adminName");

if(nameBox){

  const mySnap = await getDoc(
    doc(db,"users",user.uid)
  );

  if(mySnap.exists()){

    const name = mySnap.data().name || "Admin";

    nameBox.innerText = "Hello, " + name;

  }else{

    nameBox.innerText = "Hello";

  }
}


  if (!user) return;

  const snap = await getDoc(doc(db, "users", user.uid));

  if (!snap.exists()) return;

  currentRole = snap.data().role || "player";

  if (page === "dashboard.html") {
    

    if (!["moderator","admin","superadmin"].includes(currentRole)) {

      location = "index.html";
      return;
    }
if(currentRole==="superadmin"){
  initCollegeFilter(); // only init, don't show
}


    await loadUsers();
    loadLogs();
    loadDeletedUsers();
    initSearch();
  }


});


// ================= REDIRECT =================

function redirectUser(data){

  if(data.banned){
    location="banned.html";
    return;
  }

 if(["moderator","admin","superadmin"].includes(data.role)){
  location="dashboard.html";
  return;
}


  if(data.status==="verified"){
    location="play.html";
    return;
  }

  location="pending.html";
}


// ================= LOGIN =================

const loginBtn = document.getElementById("loginBtn");

if (loginBtn) {

  loginBtn.addEventListener("click", async () => {

    try {

      const provider = new GoogleAuthProvider();

      const res = await signInWithPopup(auth, provider);

      const user = res.user;

      const snap = await getDoc(
        doc(db,"users",user.uid)
      );

      if(!snap.exists()){
        location="register.html";
        return;
      }

      redirectUser(snap.data());

    } catch(e){

      console.error("LOGIN ERROR:",e);
      alert(e.message);

    }

  });

}


// ================= LOAD USERS =================



// fallback for old users




  async function loadUsers(){

  const list = document.getElementById("userList");
  if(!list) return;

  // My profile
  const mySnap = await getDoc(
    doc(db,"users",currentUser.uid)
  );

  if(!mySnap.exists()) return;

  const myCollege =
    mySnap.data().college || "";

  let qRef;

  // Superadmin = see all
  if(currentRole === "superadmin"){

    qRef = collection(db,"users");

  }else{

    // Admin / Moderator = only own college
    qRef = query(
      collection(db,"users"),
      where("college","==",myCollege)
    );
  }

  allUsers = [];

  const snap = await getDocs(qRef);

  snap.forEach(d=>{
    allUsers.push({id:d.id,...d.data()});
  });

  renderUsers(allUsers);
}





// ================= RENDER USERS =================

function renderUsers(users){

  const list = document.getElementById("userList");

  list.innerHTML="";

  users.forEach(u=>{

    const isSuper = u.role==="superadmin";

    const tr=document.createElement("tr");

    tr.innerHTML=`

      <td>${u.name||"-"}</td>
      <td>${u.collegeName || u.college || "-"}</td>
      <td>${u.studentId||"-"}</td>
      <td>${u.email||"-"}</td>

      <td>${
        currentRole==="superadmin"
        ? (u.phone||"-")
        : "🔒 Hidden"
      }</td>

      <td>${u.gender||"-"}</td>
      <td>${u.status||"-"}</td>
      <td>${u.role||"-"}</td>

      <td>
        <div class="action-box">

  ${
    !isSuper
    ? `
    <button
    ${
  (currentRole==="superadmin" || currentRole==="admin")
  ? `
    <button
      class="btn-approve"
      onclick="toggleVerify('${u.id}')">
      ${u.status==="verified"?"Reject":"Approve"}
    </button>
  `
  : ""
}

    <button
      class="btn ban"
      onclick="toggleBan('${u.id}',${u.banned})">
      ${u.banned?"Unban":"Ban"}
    </button>

    <button
      class="btn kick"
      onclick="kickPlayer('${u.id}')">
      Kick
    </button>

    <button
      class="btn mute"
      onclick="mutePlayer('${u.id}')">
      Mute
    </button>
    `
    : "<b>Owner</b>"
  }

  ${
    currentRole==="superadmin" && !isSuper
    ? roleButtons(u.id,u.role) + `
    <button
      class="btn delete"
      onclick="deleteUser('${u.id}')">
      Delete
    </button>`
    : ""
  }

</div>

      </td>
    `;

    list.appendChild(tr);

  });

}


// ================= SEARCH =================

function initSearch(){

  const box = document.getElementById("searchBox");
  const sug = document.getElementById("suggestions");

  if(!box) return;

  box.addEventListener("input",()=>{

    const q = box.value.toLowerCase().trim();

    if(!q){

      sug.style.display="none";
      renderUsers(allUsers);
      return;

    }

    const matches = allUsers.filter(u=>

      (u.name||"").toLowerCase().includes(q) ||
      (u.email||"").toLowerCase().includes(q) ||
      ((u.collegeName || u.college || "")).toLowerCase().includes(q)
 ||
      (u.studentId||"").toLowerCase().includes(q) ||
      (u.phone||"").toLowerCase().includes(q)

    );

    renderUsers(matches);

    showSuggestions(matches);

  });

}


// ================= SUGGESTIONS =================

function showSuggestions(list){

  const sug = document.getElementById("suggestions");

  sug.innerHTML="";

  if(list.length===0){

    sug.style.display="none";
    return;

  }

  list.slice(0,6).forEach(u=>{

    const div=document.createElement("div");

    div.className="suggest-item";

    div.innerHTML=`
      <b>${u.name||"-"}</b><br>
      <small>${u.collegeName||"-"}</small>
    `;

    div.onclick=()=>{

      document.getElementById("searchBox").value = u.name;

      renderUsers([u]);

      sug.style.display="none";

    };

    sug.appendChild(div);

  });

  sug.style.display="block";

}


// ================= ROLE =================

function roleButtons(uid,role){

  if(role==="superadmin") return "";

  return `

    <button
      class="btn-mod"
      onclick="setRole('${uid}','moderator')">
      Mod
    </button>

    <button
      class="btn-admin"
      onclick="setRole('${uid}','admin')">
      Admin
    </button>

    <button
      class="btn-player"
      onclick="setRole('${uid}','player')">
      Player
    </button>
  `;
}

// ================= DELETE =================

window.deleteUser = async(uid)=>{

  if(currentRole!=="superadmin"){
    alert("Only owner can delete");
    return;
  }

  if(!confirm("Delete this user?")) return;

  const ref = doc(db,"users",uid);

  const snap = await getDoc(ref);

  if(!snap.exists()) return;

  await setDoc(
    doc(db,"deletedUsers",uid),
    {
      ...snap.data(),
      deletedAt:serverTimestamp()
    }
  );

  await deleteDoc(ref);

  await addLog("delete",uid,"deleted");

  loadUsers();
  loadDeletedUsers();
};


// ================= RESTORE =================

window.restoreUser = async(uid)=>{

  if(currentRole!=="superadmin"){
    alert("Only owner can restore");
    return;
  }

  if(!confirm("Restore this user?")) return;

  const ref = doc(db,"deletedUsers",uid);

  const snap = await getDoc(ref);

  if(!snap.exists()) return;

  await setDoc(
    doc(db,"users",uid),
    snap.data()
  );

  await deleteDoc(ref);

  await addLog("restore",uid,"restored");

  loadUsers();
  loadDeletedUsers();
};


// ================= LOAD DELETED USERS =================

// ================= LOAD DELETED USERS =================

async function loadDeletedUsers(){

  const box = document.getElementById("deletedList");
  if(!box) return;

  const snap = await getDocs(collection(db,"deletedUsers"));

  box.innerHTML="";

  if(snap.empty){
    box.innerHTML="<p style='opacity:0.6'>No deleted users</p>";
    return;
  }

  const NOW = Date.now();
  const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

  snap.forEach(d=>{

    const u = d.data();

    let daysLeft = "-";

    if(u.deletedAt){

      const deletedTime =
        u.deletedAt.toDate().getTime();

      const diff =
        THIRTY_DAYS - (NOW - deletedTime);

      daysLeft =
        Math.max(
          Math.ceil(diff / (1000*60*60*24)),
          0
        );
    }

    const div = document.createElement("div");

    div.style.display="flex";
    div.style.justifyContent="space-between";
    div.style.alignItems="center";
    div.style.padding="6px 0";
    div.style.borderBottom="1px solid #1e3a8a";
    div.style.fontSize="13px";

    div.innerHTML = `
      <span>
        <b>${u.name||"-"}</b>
        (${u.email||"-"})
        | Deletes in: <b>${daysLeft}</b> days
      </span>

      <button
        style="padding:3px 8px;font-size:11px"
        onclick="restoreUser('${d.id}')">
        Restore
      </button>
    `;

    box.appendChild(div);

  });
}



// ================= ACTIONS =================

window.setRole=async(uid,newRole)=>{

  if(currentRole!=="superadmin"){
    alert("No permission");
    return;
  }

  if(!confirm("Change role?")) return;

  await updateDoc(doc(db,"users",uid),{role:newRole});

  await addLog("role",uid,newRole);

  loadUsers();
};


window.toggleVerify=async(id)=>{

  const ref=doc(db,"users",id);

  const snap=await getDoc(ref);

  if(!snap.exists()) return;

  const newStatus=
    snap.data().status==="verified"
    ? "rejected"
    : "verified";

  await updateDoc(ref,{status:newStatus});

  await addLog("verify",id,newStatus);

  loadUsers();
};

window.toggleBan=async(id,banned)=>{

  if(currentRole==="moderator"){
    alert("Moderators cannot ban");
    return;
  }


  const snap=await getDoc(doc(db,"users",id));

  if(snap.data().role==="superadmin"){
    alert("Cannot ban owner");
    return;
  }

  await updateDoc(
    doc(db,"users",id),
    {banned:!banned}
  );

  await addLog("ban",id,!banned);

  loadUsers();
};


// ================= LOGS =================

async function addLog(action,id,value){

  await addDoc(collection(db,"adminLogs"),{

    admin:currentUser.email,

    action,
    targetId:id,
    value,

    time:serverTimestamp()
  });
}


async function loadLogs(){

  const body=document.getElementById("logBody");
  if(!body) return;

  const q=query(
    collection(db,"adminLogs"),
    orderBy("time","desc")
  );

  const snap=await getDocs(q);

  body.innerHTML="";

  snap.forEach(d=>{

    const l=d.data();

    const tr=document.createElement("tr");

    tr.innerHTML=`

      <td>${l.time?.toDate().toLocaleString()||"-"}</td>
      <td>${l.admin||"-"}</td>
      <td>${l.action||"-"}</td>
      <td>${l.value||"-"}</td>

    `;

    body.appendChild(tr);

  });
}

// ================= REGISTER =================

const submitBtn = document.getElementById("submit");

if(submitBtn){

  submitBtn.onclick = async()=>{

    if(!auth.currentUser){
      alert("Please wait... Login loading");
      return;
    }

    const user = auth.currentUser;

    const name =
      document.getElementById("name")?.value.trim();

    const collegeInput =
      document.getElementById("college");

    const college = collegeInput.value.trim();
   
    const studentId =
      document.getElementById("studentId")?.value.trim();

    const phone =
      document.getElementById("phone")?.value.trim();

    const gender =
      document.getElementById("gender")?.value;

    if(!name || !college || !studentId || !phone || !gender){
  alert("Fill all fields");
  return;
}


    const ref = doc(db,"users",user.uid);

    const old = await getDoc(ref);

    if(old.exists()){
      redirectUser(old.data());
      return;
    }

    try{

      await setDoc(ref,{
  name,
  college,   // <-- keep this
  studentId,
  phone,
  gender,
  email:user.email,
  role:"player",
  status:"pending",
  banned:false,
  createdAt:serverTimestamp()
});

      location="pending.html";

    }catch(e){

      console.error("REGISTER ERROR:",e);
      alert("Register failed");

    }
  };
}

// ================= LIVE ACTIONS =================

window.kickPlayer = async(uid)=>{

  if(!["moderator","admin","superadmin"].includes(currentRole)){
    alert("No permission");
    return;
  }

  const reason = prompt("Kick reason:");

  if(!reason) return;

  await addDoc(collection(db,"liveActions"),{

    type:"kick",
    target:uid,
    reason,
    by:currentUser.email,
    time:serverTimestamp()
  });

  await addLog("kick",uid,reason);
};


window.mutePlayer = async(uid)=>{

  if(!["moderator","admin","superadmin"].includes(currentRole)){
    alert("No permission");
    return;
  }

  await addDoc(collection(db,"liveActions"),{

    type:"mute",
    target:uid,
    by:currentUser.email,
    time:serverTimestamp()
  });

  await addLog("mute",uid,"mic");
};


// ================= LOGOUT =================

window.logout=async()=>{

  await signOut(auth);

  location="index.html";
};

// ================= COLLEGE FILTER (SUPERADMIN) =================

function initCollegeFilter(){

  const input = document.getElementById("collegeFilter");
  const box = document.getElementById("collegeFilterList");

  if(!input || !box) return;

  input.addEventListener("input",()=>{

    const q = input.value.toLowerCase().trim();

    if(!q){
      box.innerHTML="";
      box.style.display="none";
      renderUsers(allUsers);
      return;
    }

    const matches = allUsers.filter(u=>
      (u.collegeName || u.college || "")

      .toLowerCase()
      .includes(q)
    );

    box.innerHTML="";

    matches.slice(0,6).forEach(u=>{

      const div=document.createElement("div");
      div.className="suggest-item";
      div.textContent = u.collegeName || u.college || "-";


      div.onclick=()=>{

        input.value = u.collegeName || u.college || "-";


        renderUsers(
          allUsers.filter(x=>
            (x.collegeId===u.collegeId)
          )
        );

        box.style.display="none";
      };

      box.appendChild(div);

    });

    box.style.display="block";
  });
}

// ================= FILTER TOGGLE =================

document.addEventListener("DOMContentLoaded", () => {

  const filterBtn = document.getElementById("filterBtn");
  const filterBox = document.getElementById("collegeFilterBox");

  if (!filterBtn || !filterBox) return;

  filterBtn.addEventListener("click", (e) => {
    e.preventDefault();

    filterBox.classList.toggle("hidden");
  });

});
// ================= COLLEGE AUTOCOMPLETE =================

let colleges = [];

// Load colleges.json
async function loadColleges() {
  try {
    const res = await fetch("colleges.json");
    colleges = await res.json();
  } catch (e) {
    console.error("Failed to load colleges:", e);
  }
}

// Initialize autocomplete
function initCollegeAutocomplete() {

  const input = document.getElementById("college");
  const box = document.getElementById("collegeSuggestions");

  if (!input || !box) return;

  // Load once
  if (colleges.length === 0) {
    loadColleges();
  }

  input.addEventListener("input", () => {

    const query = input.value.toLowerCase().trim();

    box.innerHTML = "";

    if (!query) {
      box.style.display = "none";
      return;
    }

    const matches = colleges.filter(c =>
      c.name.toLowerCase().includes(query)
    );

    matches.slice(0, 10).forEach(c => {

      const div = document.createElement("div");

      div.className = "suggest-item";
      div.textContent = c.name;

      div.onclick = () => {
        input.value = c.name;
        box.style.display = "none";
      };

      box.appendChild(div);

    });

    box.style.display =
      matches.length ? "block" : "none";

  });

  // Hide when clicking outside
  document.addEventListener("click", (e) => {
    if (!input.contains(e.target)) {
      box.style.display = "none";
    }
  });
}

// Start on page load
if (page === "register.html") {
  initCollegeAutocomplete();
}



