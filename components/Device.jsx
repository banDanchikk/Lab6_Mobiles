import { View, Text, TouchableOpacity, StyleSheet } from "react-native"
import { Feather } from "@expo/vector-icons"
import { useState, useEffect } from "react"
import { useSQLiteContext } from "expo-sqlite"
import { collection, addDoc } from "firebase/firestore"
import { db } from "../firebase"
import { useRef } from "react";

export default function Device({ deviceId, firebaseId, color, name, onDelete }) {
    const sql = useSQLiteContext();
    const intervalRef = useRef(null);

    const [isRecording, setIsRecording] = useState(false);
    const [intervalId, setIntervalId] = useState(null);
    const [currentValue, setCurrentValue] = useState(null);

    const generateAzimuth = () => {
        return (Math.random() * 360).toFixed(2);
    };

    const saveToLocal = async (value) => {
        await sql.runAsync(
            `INSERT INTO sensor_data (device_id, value, timestamp)
             VALUES (?, ?, ?)`,
            [deviceId, value, Date.now()]
        );
    };

    const saveToFirebase = async (value) => {
        console.log("Saving to Firebase...", { firebaseId, value });

        if (!firebaseId) return console.log("No firebaseId!");

        try {
            const measurementsCol = collection(db, "measurements");
            const docRef = await addDoc(measurementsCol, {
                deviceId: firebaseId,
                value,
                timestamp: Date.now()
            });
            console.log("Saved doc with id:", docRef.id);
        } catch (err) {
            console.log("Firestore error:", err);
        }
    };

    const startRecording = () => {
        if (isRecording) return;
        setIsRecording(true);

        intervalRef.current = setInterval(() => {
            (async () => {
                const az = generateAzimuth();
                setCurrentValue(az);
                await saveToLocal(az);
                await saveToFirebase(az);
            })();
        }, 10000);
    };

    const stopRecording = () => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
        setIsRecording(false);
    };

    useEffect(() => {
        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, []);

    return (
        <View style={styles.conteiner}>
            <View style={[styles.leftStripe, { backgroundColor: color }]} />

            <View style={{ flexDirection: "column", flex: 1, paddingLeft: 10 }}>
                <Text>{name}</Text>
                <Text style={{ fontSize: 12, color: "gray" }}>
                    Поточне значення: {currentValue ?? "..."}
                </Text>
            </View>

            <View style={styles.btnContainer}>
                <TouchableOpacity style={styles.btn} onPress={isRecording ? stopRecording : startRecording}>
                    <Feather name={isRecording ? "pause" : "play"} size={18} />
                </TouchableOpacity>

                <TouchableOpacity style={styles.btn} onPress={onDelete}>
                    <Feather name="trash-2" size={18} />
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    conteiner: {
        width: '90%',
        height: 70,
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#fff',
        borderWidth: 1,
        borderRadius: 10,
        marginBottom: 10,
        flexDirection: 'row',
        overflow: 'hidden',
        paddingRight: 10
    },
    leftStripe: {
        width: 8,
        height: '100%',
    },
    btn: {
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        width: 32,
        height: 32,
        borderRadius: 6
    },
    btnContainer: {
        flexDirection: 'row',
        gap: 10
    }
});
