const express = require("express");
const admin = require("firebase-admin");
const bodyParser = require("body-parser");
const cors = require("cors");

const serviceAccount = require("./flutter-global-chat-app-965f3-0b1377c8599f.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const app = express();

app.use(cors({
  origin: "*"
}));

app.use(bodyParser.json());

const db = admin.firestore();


// ✅ Health check route
app.get("/", (req, res) => {
  res.send("Chat Backend Running 🚀");
});


// 📩 Send message + notification
app.post("/send", async (req, res) => {
  try {
    const { text, sender } = req.body;

    // validation
    if (!text || !sender) {
      return res.status(400).json({
        success: false,
        message: "text and sender required"
      });
    }

    // save message to Firestore
    await db.collection("messages").add({
      text,
      sender,
      time: admin.firestore.FieldValue.serverTimestamp(),
    });

    // get all users
    const usersSnapshot = await db.collection("users").get();

    let tokens = [];

    usersSnapshot.forEach(doc => {
      const token = doc.data().fcmToken;
      if (token) {
        tokens.push(token);
      }
    });

    // if no tokens
    if (tokens.length === 0) {
      return res.json({
        success: true,
        message: "Message saved but no tokens found"
      });
    }

    // 🔥 send push notification (UPDATED METHOD)
    await admin.messaging().sendEachForMulticast({
      tokens: tokens,
      notification: {
        title: sender,
        body: text,
      },
      data: {
        click_action: "FLUTTER_NOTIFICATION_CLICK"
      }
    });

    return res.json({
      success: true,
      message: "Message sent + notification delivered"
    });

  } catch (error) {
    console.error("ERROR:", error);
    return res.status(500).json({
      success: false,
      error: error.toString()
    });
  }
});


// 🚀 start server
app.listen(3000, "0.0.0.0", () => {
  console.log("Server running on port 3000 🚀");
});