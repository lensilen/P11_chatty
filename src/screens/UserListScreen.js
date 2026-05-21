import { signOut } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { auth, db } from "../firebase/config";
import { registerForPushNotifications } from "../utils/notifications";

export default function UserListScreen({ navigation, currentUser }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!currentUser?.uid) {
      setLoading(false);
      return undefined;
    }

    let unsubscribe;
    let cancelled = false;

    const connectUsers = async () => {
      try {
        await currentUser.getIdToken(true);
        if (cancelled) return;

        updateDoc(doc(db, "users", currentUser.uid), {
          isOnline: true,
        }).catch(() => {});

        registerForPushNotifications(currentUser.uid).catch(() => {});

        const q = query(collection(db, "users"), orderBy("name"));
        unsubscribe = onSnapshot(
          q,
          (snap) => {
            const list = snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .filter((u) => u.uid !== currentUser.uid);
            setUsers(list);
            setLoading(false);
          },
          () => {
            setLoading(false);
          },
        );
      } catch {
        setLoading(false);
      }
    };

    connectUsers();

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
  }, [currentUser]);

  const handleLogout = async () => {
    if (!currentUser?.uid) {
      await signOut(auth);
      return;
    }

    try {
      await updateDoc(doc(db, "users", currentUser.uid), {
        isOnline: false,
        lastSeen: serverTimestamp(),
      });
    } catch {
    } finally {
      await signOut(auth);
    }
  };

  const deleteUser = async (user) => {
    try {
      await deleteDoc(doc(db, "users", user.id));
    } catch {
    }
  };

  const confirmDeleteUser = (user) => {
    Alert.alert(
      "Hapus kontak?",
      `Hapus ${user.name || user.email} dari daftar pengguna?`,
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
          style: "destructive",
          onPress: () => deleteUser(user),
        },
      ],
    );
  };

  const confirmDeleteAllUsers = () => {
    Alert.alert(
      "Hapus semua kontak?",
      "Semua pengguna yang tampil di daftar ini akan dihapus dari Firestore.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus Semua",
          style: "destructive",
          onPress: async () => {
            setDeleting(true);
            try {
              await Promise.all(
                users.map((user) => deleteDoc(doc(db, "users", user.id))),
              );
            } catch {
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  const renderUser = ({ item }) => (
    <TouchableOpacity
      style={styles.userCard}
      onPress={() => navigation.navigate("Chat", { otherUser: item })}
    >
      <View style={styles.avatarContainer}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {item.name?.charAt(0).toUpperCase()}
          </Text>
        </View>
        <View
          style={[
            styles.onlineDot,
            { backgroundColor: item.isOnline ? "#22c55e" : "#9ca3af" },
          ]}
        />
      </View>

      <View style={styles.userInfo}>
        <Text style={styles.userName}>{item.name || "Tanpa nama"}</Text>
        <Text style={styles.userStatus}>
          {item.isOnline ? "Online" : "Offline"}
        </Text>
      </View>

      <TouchableOpacity
        style={styles.deleteBtn}
        onPress={() => confirmDeleteUser(item)}
      >
        <Text style={styles.deleteText}>Hapus</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Chat App</Text>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Keluar</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionLabel}>Pilih pengguna untuk chat:</Text>
        {users.length > 0 && (
          <TouchableOpacity
            style={[styles.clearBtn, deleting && styles.clearBtnDisabled]}
            onPress={confirmDeleteAllUsers}
            disabled={deleting}
          >
            <Text style={styles.clearText}>
              {deleting ? "Menghapus..." : "Hapus Semua"}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {users.length === 0 ? (
        <Text style={styles.empty}>
          Belum ada pengguna lain. Minta teman kamu daftar!
        </Text>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id}
          renderItem={renderUser}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#4F46E5",
    padding: 16,
    paddingTop: 50,
  },
  headerTitle: { color: "#fff", fontSize: 20, fontWeight: "bold" },
  logoutBtn: { backgroundColor: "#6366f1", padding: 8, borderRadius: 8 },
  logoutText: { color: "#fff", fontSize: 14 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sectionLabel: { color: "#666", fontSize: 14 },
  clearBtn: {
    backgroundColor: "#fee2e2",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  clearBtnDisabled: { opacity: 0.6 },
  clearText: { color: "#b91c1c", fontSize: 13, fontWeight: "600" },
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: 12,
    padding: 12,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  avatarContainer: { position: "relative", marginRight: 12 },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#4F46E5",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: { color: "#fff", fontSize: 20, fontWeight: "bold" },
  onlineDot: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: "#fff",
  },
  userInfo: { flex: 1 },
  userName: { fontSize: 16, fontWeight: "600", color: "#1f2937" },
  userStatus: { fontSize: 13, color: "#6b7280", marginTop: 2 },
  deleteBtn: {
    backgroundColor: "#f3f4f6",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  deleteText: { color: "#b91c1c", fontSize: 13, fontWeight: "600" },
  empty: { textAlign: "center", marginTop: 40, color: "#9ca3af", fontSize: 15 },
});
