import Constants from "expo-constants";
import * as Device from "expo-device";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase/config";

let notificationHandlerReady = false;

const isExpoGo = Constants.appOwnership === "expo";

const ensureNotificationHandler = async () => {
  if (notificationHandlerReady) return null;

  const Notifications = await import("expo-notifications");
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
  notificationHandlerReady = true;

  return Notifications;
};

export const registerForPushNotifications = async (uid) => {
  if (isExpoGo || !Device.isDevice) {
    return null;
  }

  const Notifications = await ensureNotificationHandler();
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    alert("Izin notifikasi ditolak");
    return null;
  }

  const tokenData = await Notifications.getExpoPushTokenAsync();
  const token = tokenData.data;

  if (uid) {
    await updateDoc(doc(db, "users", uid), {
      pushToken: token,
    });
  }

  return token;
};

export const sendPushNotification = async (expoPushToken, title, body) => {
  if (!expoPushToken) return;

  await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      to: expoPushToken,
      sound: "default",
      title,
      body,
    }),
  });
};
