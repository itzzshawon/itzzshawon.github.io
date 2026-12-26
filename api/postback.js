const admin = require("firebase-admin");

if (!admin.apps.length) {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();

module.exports = async (req, res) => {
  try {
    const q = { ...req.query, ...(req.body || {}) };

    const uid = q.user_id || q.uid || q.sub_id || q.subid;
    const reward = Math.round(
      parseFloat(q.reward || q.amount || q.coins || q.points || 0)
    );
    const txId = String(
      q.transaction_id || q.tx_id || q.trans_id || q.id || Date.now()
    );
    const offerName = q.offer_name || q.offer || "Offer";
    const wall = q.wall || "RevToo";

    if (!uid || !reward) {
      return res.status(400).send("Missing user_id or reward");
    }

    const txRef = db.collection("transactions").doc(wall + "_" + txId);
    const txSnap = await txRef.get();
    if (txSnap.exists) {
      return res.status(200).send("OK");
    }

    const userRef = db.collection("users").doc(String(uid));
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
      return res.status(404).send("User not found");
    }

    await txRef.set({
      uid: String(uid),
      wall: wall,
      offerName: String(offerName),
      reward: reward,
      payout: parseFloat(q.payout || 0),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const update = {
      coins: admin.firestore.FieldValue.increment(reward),
    };
    if (reward > 0) {
      update.totalEarned = admin.firestore.FieldValue.increment(reward);
      update.offersCompleted = admin.firestore.FieldValue.increment(1);
    }
    await userRef.update(update);

    return res.status(200).send("OK");
  } catch (err) {
    console.error(err);
    return res.status(500).send("Error");
  }
};
