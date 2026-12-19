import { auth, db } from "./firebase-config.js";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, setDoc, getDoc, collection, addDoc, query, where, orderBy, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const authPage = document.getElementById('authPage');
const dashboard = document.getElementById('dashboard');
let currentUser = null;
let userBalance = 0;
let currentPricePer1000 = 2.50;

document.getElementById('loginBtn').onclick = async () => {
  try { await signInWithEmailAndPassword(auth, email.value, password.value); }
  catch(e){ document.getElementById('authError').innerText = e.message; }
};
document.getElementById('signupBtn').onclick = async () => {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.value, password.value);
    await setDoc(doc(db, "users", cred.user.uid), { email: cred.user.email, balance: 0, createdAt: serverTimestamp() });
  } catch(e){ document.getElementById('authError').innerText = e.message; }
};
document.getElementById('logoutBtn').onclick = () => signOut(auth);
document.getElementById('serviceSelect').onchange = (e) => { currentPricePer1000 = parseFloat(e.target.value.split('|')[1]); updateTotal(); };
document.getElementById('orderQty').oninput = updateTotal();

function updateTotal(){
  const qty = parseInt(document.getElementById('orderQty').value || 0);
  const total = (qty / 1000) * currentPricePer1000 * 100;
  document.getElementById('totalCharge').innerText = `Rs. ${total.toFixed(2)}`;
}
onAuthStateChanged(auth, async (user) => {
  if(user){
    currentUser = user;
    authPage.classList.add('hidden'); dashboard.classList.remove('hidden');
    document.getElementById('userEmail').innerText = user.email;
    loadBalance(); loadOrders();
  } else { authPage.classList.remove('hidden'); dashboard.classList.add('hidden'); }
});
async function loadBalance(){
  const snap = await getDoc(doc(db, "users", currentUser.uid));
  if(snap.exists()){ userBalance = snap.data().balance || 0; document.getElementById('balance').innerText = `Rs. ${userBalance.toFixed(2)}`; }
}
function loadOrders(){
  const q = query(collection(db, "orders"), where("userId","==", currentUser.uid), orderBy("createdAt","desc"));
  onSnapshot(q, (snapshot) => {
    const list = document.getElementById('ordersList'); list.innerHTML = "";
    snapshot.forEach(docSnap => {
      const o = docSnap.data();
      list.innerHTML += `<div class="border p-3 rounded flex justify-between"><div><b>${o.service}</b><br>${o.link} - Qty: ${o.quantity}</div><div><span class="bg-yellow-100 px-2 py-1 rounded">${o.status}</span><br>Rs. ${o.charge}</div></div>`;
    });
    if(snapshot.empty) list.innerHTML = "<p class='text-gray-400'>තවම Order නෑ</p>";
  });
}
document.getElementById('placeOrderBtn').onclick = async () => {
  const serviceVal = document.getElementById('serviceSelect').value.split('|');
  const serviceName = document.getElementById('serviceSelect').selectedOptions[0].text;
  const link = document.getElementById('orderLink').value;
  const qty = parseInt(document.getElementById('orderQty').value);
  const charge = (qty / 1000) * parseFloat(serviceVal[1]) * 100;
  if(!link) return alert("Link එක දාන්න");
  if(charge > userBalance) return alert("Balance මදි!");
  await addDoc(collection(db, "orders"), { userId: currentUser.uid, service: serviceName, providerServiceId: serviceVal[2], link, quantity: qty, charge, status: "Pending", createdAt: serverTimestamp() });
  document.getElementById('orderMsg').innerText = "Order එක දැම්මා!";
};
updateTotal();