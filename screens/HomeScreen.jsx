import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Dimensions } from "react-native";
import { useState, useEffect } from "react";
import Device from "../components/Device";
import { collection, addDoc, deleteDoc, doc } from "firebase/firestore";
import { db as firestoreDb } from "../firebase";
import { useSQLiteContext } from 'expo-sqlite';
import { LineChart } from 'react-native-chart-kit';

const chartWidth = Dimensions.get('window').width - 60;

export default function HomeScreen({ route }) {
  const { userUid } = route.params;
  const sql = useSQLiteContext();

  const [devices, setDevices] = useState([]);
  const colors = ['red', 'green', 'blue', 'purple', 'orange', 'teal'];
  const [screen, setScreen] = useState('Пристрої');
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [stats, setStats] = useState({ avg: 0, min: 0, max: 0, count: 0 });
  const [showDropdown, setShowDropdown] = useState(true);
  const [filter, setFilter] = useState('all');
  const [chartData, setChartData] = useState([]);

  const loadDevices = async () => {
    try {
      const rows = await sql.getAllAsync(
        `SELECT id, device_name, device_color, firebase_id FROM devices WHERE user_uid = ?`,
        [userUid]
      );
      setDevices(rows);
    } catch (err) {
      console.log("Error loading devices:", err);
    }
  };

  const addDeviceLocal = async (deviceName, deviceColor, firebaseId) => {
    const timestamp = Date.now();
    await sql.runAsync(
      `INSERT INTO devices (user_uid, device_name, device_color, firebase_id, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [userUid, deviceName, deviceColor, firebaseId, timestamp]
    );
  };

  const addDeviceFirebase = async (deviceName, deviceColor) => {
    const devicesCol = collection(firestoreDb, 'devices');
    const docRef = await addDoc(devicesCol, {
      userUid,
      deviceName,
      deviceColor,
      createdAt: Date.now()
    });
    return docRef.id;
  };

  const deleteDeviceLocal = async (deviceId) => {
    await sql.runAsync(`DELETE FROM devices WHERE id = ?`, [deviceId]);
    setDevices(devices.filter(d => d.id !== deviceId));
  };

  const deleteDeviceFirebase = async (firebaseId) => {
    if (!firebaseId) return;
    const deviceRef = doc(firestoreDb, 'devices', firebaseId);
    await deleteDoc(deviceRef);
  };

  const addDevice = async () => {
    try {
      const newId = devices.length + 1;
      const randomColor = colors[Math.floor(Math.random() * colors.length)];
      const deviceName = `Пристрій ${newId}`;
      const firebaseId = await addDeviceFirebase(deviceName, randomColor);
      await addDeviceLocal(deviceName, randomColor, firebaseId);
      await loadDevices();
    } catch (err) {
      console.log("Error adding device:", err);
    }
  };

  const loadStats = async (deviceId) => {
    try {
      const rows = await sql.getAllAsync(
        `SELECT value FROM sensor_data WHERE device_id = ?`,
        [deviceId]
      );

      if (rows.length === 0) {
        setStats({ avg: 0, min: 0, max: 0, count: 0 });
        return;
      }

      const numbers = rows.map(r => parseFloat(r.value));
      setStats({
        avg: (numbers.reduce((a, b) => a + b, 0) / numbers.length).toFixed(2),
        min: Math.min(...numbers).toFixed(2),
        max: Math.max(...numbers).toFixed(2),
        count: numbers.length
      });
    } catch (err) {
      console.log("Error loading stats:", err);
    }
  };

  const loadChartData = async (deviceId, filterType) => {
    if (!deviceId) return;
    let query = `SELECT value, timestamp FROM sensor_data WHERE device_id = ?`;
    const params = [deviceId];

    if (filterType === '1h') {
      query += " AND timestamp >= ?";
      params.push(Date.now() - 60*60*1000);
    } else if (filterType === 'today') {
      const startOfDay = new Date();
      startOfDay.setHours(0,0,0,0);
      query += " AND timestamp >= ?";
      params.push(startOfDay.getTime());
    }

    try {
      const rows = await sql.getAllAsync(query, params);
      setChartData(rows);
    } catch (err) {
      console.log("Error loading chart data:", err);
    }
  };

  useEffect(() => { loadDevices(); }, []);

  return (
    <View style={styles.conteiner}>
      <Text style={{ position: 'absolute', top: 100, fontSize: 20, fontWeight: 'bold' }}>{screen}</Text>

      {screen === 'Пристрої' && (
        <View style={{ height: '50%', justifyContent: 'center', alignItems: 'center' }}>
          <View style={styles.deviceContainer}>
            {devices.map(d => (
              <Device
                key={d.id}
                deviceId={d.id}
                firebaseId={d.firebase_id}
                color={d.device_color}
                name={d.device_name}
                onDelete={() => {
                  deleteDeviceLocal(d.id);
                  deleteDeviceFirebase(d.firebase_id);
                }}
              />
            ))}
          </View>

          <TouchableOpacity style={styles.addBtn} onPress={addDevice}>
            <Text style={{ color: 'white', fontSize: 18 }}>Додати пристрій</Text>
          </TouchableOpacity>
        </View>
      )}

      {screen === 'Статистика' && (
        <>
          <Text style={styles.title}>Статистика</Text>
          <View style={{ width: '100%', marginTop: 20 }}>
            <View style={styles.dropdownContainer}>
              <Text style={{ marginBottom: 5 }}>Оберіть пристрій:</Text>

              <TouchableOpacity
                style={styles.dropdown}
                onPress={() => setShowDropdown(prev => !prev)}
              >
                <Text>
                  {selectedDevice
                    ? devices.find(d => d.id === selectedDevice)?.device_name
                    : "Не вибрано"}
                </Text>
              </TouchableOpacity>

              {showDropdown && (
                <View style={styles.dropdownList}>
                  {devices.map(d => (
                    <TouchableOpacity
                      key={d.id}
                      style={styles.dropdownItem}
                      onPress={() => {
                        setSelectedDevice(d.id);
                        setShowDropdown(false);
                        loadStats(d.id);
                      }}
                    >
                      <Text>{d.device_name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            {selectedDevice && (
              <View style={{ marginTop: 20 }}>
                <Text>Середнє значення: {stats.avg}°</Text>
                <Text>Мінімальне: {stats.min}°</Text>
                <Text>Максимальне: {stats.max}°</Text>
                <Text>Кількість записів: {stats.count}</Text>
              </View>
            )}
          </View>
        </>
      )}

      {screen === 'Графіки' && (
        <View style={{ width: '100%', marginTop: 20, alignItems: 'center' }}>
          <Text style={styles.title}>Графік зміни азимуту</Text>

          <View style={styles.dropdownContainer}>
            <Text style={{ marginBottom: 5 }}>Оберіть пристрій:</Text>

            <TouchableOpacity
              style={styles.dropdown}
              onPress={() => setShowDropdown(prev => !prev)}
            >
              <Text>
                {selectedDevice
                  ? devices.find(d => d.id === selectedDevice)?.device_name
                  : "Не вибрано"}
              </Text>
            </TouchableOpacity>

            {showDropdown && (
              <View style={styles.dropdownList}>
                {devices.map(d => (
                  <TouchableOpacity
                    key={d.id}
                    style={styles.dropdownItem}
                    onPress={() => {
                      setSelectedDevice(d.id);
                      setShowDropdown(false);
                      loadChartData(d.id, filter);
                    }}
                  >
                    <Text>{d.device_name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          <View style={styles.filters}>
            <TouchableOpacity
              style={[styles.filterButton, filter === '1h' && styles.activeFilter]}
              onPress={() => {
                setFilter('1h');
                loadChartData(selectedDevice, '1h');
              }}
            >
              <Text>1 година</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterButton, filter === 'today' && styles.activeFilter]}
              onPress={() => {
                setFilter('today');
                loadChartData(selectedDevice, 'today');
              }}
            >
              <Text>Сьогодні</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterButton, filter === 'all' && styles.activeFilter]}
              onPress={() => {
                setFilter('all');
                loadChartData(selectedDevice, 'all');
              }}
            >
              <Text>Усі</Text>
            </TouchableOpacity>
          </View>

          {selectedDevice && chartData.length > 0 ? (
            <ScrollView horizontal>
              <LineChart
                data={{
                  labels: chartData.filter((_, i) => i % 10 === 0).map(d =>
                    new Date(d.timestamp).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
                  ),
                  datasets: [
                    {
                      data: chartData.map(d => parseFloat(d.value)),
                      color: (opacity = 1) => `rgba(0, 128, 0, ${opacity})`,
                    },
                  ],
                }}
                width={chartWidth}
                height={250}
                yAxisLabel=""
                chartConfig={{
                  backgroundColor: '#fff',
                  backgroundGradientFrom: '#fff',
                  backgroundGradientTo: '#fff',
                  decimalPlaces: 1,
                  color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                  labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                  style: { borderRadius: 8 },
                  propsForDots: { r: '3', strokeWidth: '2', stroke: '#00ff00' },
                }}
                bezier
                style={{ marginVertical: 20, borderRadius: 8 }}
              />
            </ScrollView>
          ) : (
            <Text style={{ marginTop: 20 }}>Оберіть пристрій або немає даних</Text>
          )}
        </View>
      )}

      {/* Навігація */}
      <View style={styles.nav}>
        <TouchableOpacity style={styles.page} onPress={() => setScreen('Пристрої')}><Text style={{ color: 'white' }}>Головна</Text></TouchableOpacity>
        <TouchableOpacity style={styles.page} onPress={() => setScreen('Статистика')}><Text style={{ color: 'white' }}>Статистика</Text></TouchableOpacity>
        <TouchableOpacity style={styles.page} onPress={() => setScreen('Графіки')}><Text style={{ color: 'white' }}>Графіки</Text></TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  conteiner: { flex: 1, padding: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', position: 'relative' },
  deviceContainer: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: '100%' },
  addBtn: { width: '100%', padding: 12, backgroundColor: '#4287f5', borderRadius: 8, alignItems: 'center', marginTop: 10, position: 'absolute', top: 10 },
  nav: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', bottom: 100, width: '90%' },
  page: { backgroundColor: '#4287f5', padding: 10, borderRadius: 10 },
  dropdownContainer: { width: '100%' },
  dropdown: { padding: 12, borderWidth: 1, borderRadius: 8, backgroundColor: '#f0f0f0' },
  dropdownList: { borderWidth: 1, borderRadius: 8, backgroundColor: '#fff', marginTop: 5, maxHeight: 200 },
  dropdownItem: { padding: 12, borderBottomWidth: 1, borderColor: '#ddd' },
  filters: { flexDirection: 'row', marginTop: 10, justifyContent: 'space-around', width: '100%' },
  filterButton: { padding: 8, borderWidth: 1, borderRadius: 6 },
  activeFilter: { backgroundColor: '#4287f5', borderColor: '#4287f5', color: '#fff' },
  title: { fontSize: 18, fontWeight: 'bold' }
});
