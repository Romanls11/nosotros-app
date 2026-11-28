// 🔔 Recordatorio diario "inteligente" de la pregunta del día.
// - Es un aviso LOCAL (lo programa el propio teléfono): no depende de internet ni de las notificaciones push.
// - Trae el texto de la pregunta de cada día y NO suena hoy si ya respondiste.
// - Se reprograman los próximos 7 días cada vez que abres la app.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { dailyQuestionFor, todayKey } from './daily';

const KEY = 'nosotros.recordatorio';
const PREFIX = 'recordatorio-';
export const DEFAULT_REMINDER = { enabled: true, hour: 20, minute: 0 };

export const REMINDER_TIMES = [
  { hour: 8, minute: 0 },
  { hour: 12, minute: 0 },
  { hour: 18, minute: 0 },
  { hour: 20, minute: 0 },
  { hour: 21, minute: 0 },
  { hour: 22, minute: 0 },
];

export function formatTime({ hour, minute }) {
  const h12 = ((hour + 11) % 12) + 1;
  return `${h12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'a.m.' : 'p.m.'}`;
}

export async function getReminder() {
  try {
    const v = await AsyncStorage.getItem(KEY);
    return v ? { ...DEFAULT_REMINDER, ...JSON.parse(v) } : DEFAULT_REMINDER;
  } catch {
    return DEFAULT_REMINDER;
  }
}

export async function saveReminder(settings) {
  await AsyncStorage.setItem(KEY, JSON.stringify(settings));
}

/** Pide permiso si hace falta. Devuelve true si se pueden mostrar avisos. */
export async function ensureNotificationPermission() {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Preguntas y respuestas',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    return status === 'granted';
  } catch {
    return false;
  }
}

/**
 * Reprograma los avisos de los próximos 7 días.
 * answeredToday: si ya respondiste la pregunta de hoy, hoy no suena.
 */
export async function syncReminders(coupleId, answeredToday) {
  try {
    // Quitar los avisos anteriores de este recordatorio
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((n) => n.identifier?.startsWith(PREFIX))
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
    );

    const s = await getReminder();
    if (!s.enabled || !coupleId) return;
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;

    const now = Date.now();
    for (let d = 0; d < 7; d++) {
      const when = new Date();
      when.setDate(when.getDate() + d);
      when.setHours(s.hour, s.minute, 0, 0);
      if (when.getTime() <= now) continue;
      if (d === 0 && answeredToday) continue;
      const key = todayKey(when);
      await Notifications.scheduleNotificationAsync({
        identifier: `${PREFIX}${key}`,
        content: {
          title: '☀️ ¿Ya respondieron la pregunta del día?',
          body: `${dailyQuestionFor(coupleId, key)} · No rompan la racha 🔥`,
          sound: 'default',
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: 'default' },
      });
    }
  } catch (e) {
    console.warn('No se pudo programar el recordatorio:', e?.message);
  }
}
