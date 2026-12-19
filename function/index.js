const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
admin.initializeApp();
const db = admin.firestore();
const PROVIDER_API_URL = defineSecret("PROVIDER_API_URL");
const PROVIDER_API_KEY = defineSecret("PROVIDER_API_KEY");

exports.sendOrderToProvider = onDocumentCreated({ document: "orders/{orderId}", secrets: [PROVIDER_API_URL, PROVIDER_API_KEY] },
async (event) => {
  const snap = event.data; if (!snap) return;
  const order = snap.data(); const orderId = event.params.orderId;
  if (order.status !== "Pending") return;
  try {
    const userRef = db.collection("users").doc(order.userId);
    await db.runTransaction(async (t) => {
      const userDoc = await t.get(userRef);
      const balance = userDoc.data().balance || 0;
      if (balance < order.charge) throw new Error("Balance madi");
      t.update(userRef, { balance: balance - order.charge });
    });
    const formData = new URLSearchParams();
    formData.append("key", PROVIDER_API_KEY.value());
    formData.append("action", "add");
    formData.append("service", order.providerServiceId);
    formData.append("link", order.link);
    formData.append("quantity", String(order.quantity));
    const response = await fetch(PROVIDER_API_URL.value(), { method: "POST", body: formData });
    const result = await response.json();
    if (result.order) {
      await snap.ref.update({ status: "In Progress", providerOrderId: String(result.order) });
    } else {
      await db.runTransaction(async (t) => {
        const userDoc = await t.get(userRef);
        t.update(userRef, { balance: (userDoc.data().balance || 0) + order.charge });
      });
      await snap.ref.update({ status: "Failed" });
    }
  } catch (error) { await snap.ref.update({ status: "Failed", error: error.message }); }
});