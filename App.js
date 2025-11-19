import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import AuthScreen from './screens/AuthScreen';
import HomeScreen from './screens/HomeScreen';
import { SQLiteProvider } from 'expo-sqlite';

const Stack = createStackNavigator();

export default function App() {
  return (
    <SQLiteProvider
      databaseName="sensors.db"
      onInit={async (db) => {
        await db.execAsync(`
          PRAGMA foreign_keys = ON;

          CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uid TEXT UNIQUE,
            email TEXT,
            created_at INTEGER
          );

          CREATE TABLE IF NOT EXISTS devices (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_uid TEXT,
            device_name TEXT,
            device_color TEXT,
            device_model TEXT,
            os_version TEXT,
            created_at INTEGER,
            firebase_id TEXT,
            FOREIGN KEY(user_uid) REFERENCES users(uid)
          );

          CREATE TABLE IF NOT EXISTS sensor_data (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            device_id INTEGER,
            value REAL,
            timestamp INTEGER,
            accuracy REAL,
            is_duplicate INTEGER,
            source TEXT,
            FOREIGN KEY(device_id) REFERENCES devices(id)
          );

          PRAGMA journal_mode=WAL;
        `);
      }}
    >
      <NavigationContainer>
        <Stack.Navigator initialRouteName="Auth" screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Auth" component={AuthScreen} />
          <Stack.Screen name="Home" component={HomeScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </SQLiteProvider>
  );
}
