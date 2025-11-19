import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from '../firebase';
import { useSQLiteContext } from 'expo-sqlite';

export default function AuthScreen({ navigation }) {
    const [mode, setMode] = useState('login');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const sql = useSQLiteContext()

    const toggleMode = () => {
        setMode(mode === 'login' ? 'register' : 'login');
    };

    async function saveUserLocal(db, uid, email) {
        await db.runAsync(
            `INSERT OR REPLACE INTO users (uid, email, created_at) VALUES (?, ?, ?)`,
            [uid, email, Date.now()]
        );
    }

    async function getUserLocal(db) {
        try {
            const rows = await db.getAllAsync(`SELECT * FROM users`);
            console.log("Local users:", rows);
            return rows;
        } catch (err) {
            console.log("Error getting local users:", err);
        }
    }

    async function login(email, password) {
        return await signInWithEmailAndPassword(auth, email, password);
    }

    async function register(email, password) {
        const res = await createUserWithEmailAndPassword(auth, email, password);
        const uid = res.user.uid;
        await createUserInDB(uid, email);
        return res;
    }

    async function createUserInDB(uid, email) {
        await setDoc(doc(db, "users", uid), {
            email: email,
            createdAt: new Date().toISOString(),
            role: "user"
        });
    }

    const handleAuth = async () => {
        try {
            setError('');

            let res;
            if (mode === 'login') {
                res = await login(email, password);
            } else {
                res = await register(email, password);
            }

            const uid = res.user.uid;

            await saveUserLocal(sql, uid, email);

            console.log("Auth success");

            getUserLocal(sql);


            navigation.navigate("Home", { userUid: res.user.uid });

        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>
                {mode === 'login' ? 'Вхід' : 'Реєстрація'}
            </Text>

            {error !== '' && <Text style={styles.error}>{error}</Text>}

            <TextInput
                style={styles.input}
                placeholder="Email"
                placeholderTextColor="#aaa"
                value={email}
                onChangeText={setEmail}
            />

            <TextInput
                style={styles.input}
                placeholder="Пароль"
                placeholderTextColor="#aaa"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
            />

            <TouchableOpacity style={styles.mainButton} onPress={handleAuth}>
                <Text style={styles.mainButtonText}>
                    {mode === 'login' ? 'Увійти' : 'Зареєструватись'}
                </Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={toggleMode}>
                <Text style={styles.switchText}>
                    {mode === 'login'
                        ? 'Немає акаунта? Зареєструватись'
                        : 'Вже є акаунт? Увійти'}
                </Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 30,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#fff'
    },
    title: {
        fontSize: 26,
        marginBottom: 25,
        fontWeight: '600'
    },
    error: {
        color: 'red',
        marginBottom: 10,
        fontSize: 14,
        textAlign: 'center'
    },
    input: {
        width: '100%',
        padding: 12,
        borderWidth: 1,
        borderColor: '#bbb',
        borderRadius: 8,
        marginBottom: 15,
        fontSize: 16
    },
    mainButton: {
        width: '100%',
        padding: 12,
        backgroundColor: '#4287f5',
        borderRadius: 8,
        alignItems: 'center',
        marginTop: 10
    },
    mainButtonText: {
        color: '#fff',
        fontSize: 18
    },
    switchText: {
        marginTop: 18,
        fontSize: 15,
        color: '#4287f5'
    }
});