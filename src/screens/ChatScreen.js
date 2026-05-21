import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { db } from "../firebase/config";
import { sendPushNotification } from "../utils/notifications";

export default function ChatScreen({ route, currentUser }) {
  const { otherUser } = route.params;
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(true);
  const [otherTyping, setOtherTyping] = useState(false);
  const flatListRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    if (!currentUser?.uid) {
      setLoading(false);
      return undefined;
    }

    let unsubscribe;
    let cancelled = false;

    const connectMessages = async () => {
      try {
        await currentUser.getIdToken(true);
        if (cancelled) return;

        const q = query(collection(db, "messages"), orderBy("timestamp", "asc"));
        unsubscribe = onSnapshot(
          q,
          (snap) => {
            const msgs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            setMessages(msgs);
            setLoading(false);
            setTimeout(
              () => flatListRef.current?.scrollToEnd({ animated: true }),
              100,
            );
          },
          () => {
            setLoading(false);
          },
        );
      } catch {
        setLoading(false);
      }
    };

    connectMessages();

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
  }, [currentUser]);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, "users", otherUser.uid),
      (snap) => {
        if (snap.exists()) {
          setOtherTyping(snap.data().isTyping === true);
        }
      },
      () => {},
    );

    return () => unsubscribe();
  }, [otherUser.uid]);

  const handleTyping = (text) => {
    if (!currentUser?.uid) return;

    setInputText(text);

    updateDoc(doc(db, "users", currentUser.uid), { isTyping: true }).catch(
      () => {},
    );

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    typingTimeoutRef.current = setTimeout(() => {
      updateDoc(doc(db, "users", currentUser.uid), {
        isTyping: false,
      }).catch(() => {});
    }, 2000);
  };

  const sendMessage = async () => {
    if (!inputText.trim() || !currentUser?.uid) return;

    const text = inputText.trim();
    setInputText("");

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    try {
      await updateDoc(doc(db, "users", currentUser.uid), {
        isTyping: false,
      });

      await addDoc(collection(db, "messages"), {
        text,
        senderId: currentUser.uid,
        senderName: currentUser.displayName || currentUser.email,
        timestamp: serverTimestamp(),
      });
    } catch {
      return;
    }

    try {
      const otherUserDoc = await getDoc(doc(db, "users", otherUser.uid));
      const pushToken = otherUserDoc.data()?.pushToken;
      if (pushToken) {
        await sendPushNotification(
          pushToken,
          `Pesan dari ${currentUser.displayName || currentUser.email}`,
          text,
        );
      }
    } catch {}
  };

  const renderMessage = ({ item }) => {
    const isMyMessage = item.senderId === currentUser?.uid;
    const time = item.timestamp?.toDate
      ? item.timestamp
          .toDate()
          .toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
      : "";

    return (
      <View
        style={[
          styles.bubbleWrapper,
          isMyMessage ? styles.myWrapper : styles.otherWrapper,
        ]}
      >
        {!isMyMessage && (
          <Text style={styles.senderName}>{item.senderName}</Text>
        )}
        <View
          style={[
            styles.bubble,
            isMyMessage ? styles.myBubble : styles.otherBubble,
          ]}
        >
          <Text style={[styles.messageText, isMyMessage && { color: "#fff" }]}>
            {item.text}
          </Text>
          <Text style={[styles.timeText, isMyMessage && { color: "#c7d2fe" }]}>
            {time}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={90}
    >
      <View style={styles.header}>
        <View style={styles.headerAvatar}>
          <Text style={styles.headerAvatarText}>
            {otherUser.name?.charAt(0).toUpperCase()}
          </Text>
          <View
            style={[
              styles.headerOnlineDot,
              { backgroundColor: otherUser.isOnline ? "#22c55e" : "#9ca3af" },
            ]}
          />
        </View>
        <View>
          <Text style={styles.headerName}>{otherUser.name}</Text>
          <Text style={styles.headerStatus}>
            {otherUser.isOnline ? "Online" : "Offline"}
          </Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={{ padding: 12, paddingBottom: 8 }}
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({ animated: true })
          }
        />
      )}

      {otherTyping && (
        <Text style={styles.typingIndicator}>
          {otherUser.name} sedang mengetik...
        </Text>
      )}

      <View
        style={[
          styles.inputRow,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
      >
        <TextInput
          style={styles.input}
          value={inputText}
          onChangeText={handleTyping}
          placeholder="Ketik pesan..."
          multiline
        />
        <TouchableOpacity
          style={[styles.sendBtn, !inputText.trim() && styles.sendBtnDisabled]}
          onPress={sendMessage}
          disabled={!inputText.trim()}
        >
          <Text style={styles.sendText}>Kirim</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#4F46E5",
    padding: 16,
    paddingTop: 50,
    gap: 12,
  },
  headerAvatar: { position: "relative" },
  headerAvatarText: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#818cf8",
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
    textAlign: "center",
    textAlignVertical: "center",
    lineHeight: 40,
  },
  headerOnlineDot: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#4F46E5",
  },
  headerName: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  headerStatus: { color: "#c7d2fe", fontSize: 13 },
  bubbleWrapper: { marginBottom: 8, maxWidth: "75%" },
  myWrapper: { alignSelf: "flex-end" },
  otherWrapper: { alignSelf: "flex-start" },
  senderName: {
    fontSize: 12,
    color: "#6b7280",
    marginBottom: 2,
    marginLeft: 4,
  },
  bubble: { borderRadius: 16, padding: 10, paddingHorizontal: 14 },
  myBubble: { backgroundColor: "#4F46E5", borderBottomRightRadius: 4 },
  otherBubble: {
    backgroundColor: "#fff",
    borderBottomLeftRadius: 4,
    elevation: 1,
  },
  messageText: { fontSize: 15, color: "#1f2937" },
  timeText: {
    fontSize: 11,
    color: "#9ca3af",
    marginTop: 4,
    textAlign: "right",
  },
  typingIndicator: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    color: "#6b7280",
    fontStyle: "italic",
    fontSize: 13,
  },
  inputRow: {
    flexDirection: "row",
    padding: 10,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    alignItems: "flex-end",
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: "#f3f4f6",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 100,
  },
  sendBtn: {
    backgroundColor: "#4F46E5",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  sendBtnDisabled: { backgroundColor: "#a5b4fc" },
  sendText: { color: "#fff", fontWeight: "bold" },
});
