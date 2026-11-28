// 💭 "Pensando en ti": mandar un cariño a la pareja con un solo toque.
// Llega como notificación con vibración de latido y se guarda el último
// cariño de cada quien en couples/{id}.pings[uid] = { kind, at, count }.
import { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { colors, fonts, shadow } from '../theme';
import { FadeIn, ScalePressable } from './ui';

export const THOUGHTS = [
  { key: 'pienso', emoji: '💭', label: 'Pienso en ti', said: 'está pensando en ti', title: (n) => `💭 ${n} está pensando en ti`, body: 'Toca para mandarle un cariño de vuelta 💞' },
  { key: 'abrazo', emoji: '🤗', label: 'Abrazo', said: 'te mandó un abrazo', title: (n) => `🤗 ${n} te mandó un abrazo`, body: 'De esos que duran mucho 👐' },
  { key: 'beso', emoji: '😘', label: 'Beso', said: 'te mandó un beso', title: (n) => `😘 ${n} te mandó un beso`, body: 'Muak 💋' },
  { key: 'extrano', emoji: '🥺', label: 'Te extraño', said: 'te extraña', title: (n) => `🥺 ${n} te extraña`, body: 'Cuenta los minutos para verte' },
  { key: 'animo', emoji: '💪', label: 'Ánimo', said: 'te manda ánimo', title: (n) => `💪 ${n} te manda ánimo`, body: '¡Tú puedes con todo hoy!' },
];
export const thoughtFor = (key) => THOUGHTS.find((t) => t.key === key) || THOUGHTS[0];

const COOLDOWN = 15000; // evita mandar muchos seguidos sin querer

export function timeAgo(ms) {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return 'justo ahora';
  const m = Math.floor(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'ayer' : `hace ${d} días`;
}

/** Vibración de "latido": dos golpes seguidos */
export function heartbeat() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
  setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}), 150);
}

/** Corazón que late sin parar */
function BeatingHeart() {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 140, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.4, duration: 120, useNativeDriver: true }),
        Animated.timing(v, { toValue: 1, duration: 140, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 260, useNativeDriver: true }),
        Animated.delay(700),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.22] });
  return <Animated.Text style={{ fontSize: 30, transform: [{ scale }] }}>💗</Animated.Text>;
}

/** El emoji enviado sube y se desvanece dentro de la tarjeta */
function SentFloat({ emoji }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.Text
      pointerEvents="none"
      style={{
        position: 'absolute',
        alignSelf: 'center',
        bottom: 20,
        fontSize: 54,
        opacity: v.interpolate({ inputRange: [0, 0.2, 0.75, 1], outputRange: [0, 1, 1, 0] }),
        transform: [
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -110] }) },
          { scale: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.4, 1.25, 1] }) },
        ],
      }}
    >
      {emoji}
    </Animated.Text>
  );
}

export default function ThinkingCard({ partnerName, myPing, theirPing, onSend }) {
  const [, setTick] = useState(0);
  const [sent, setSent] = useState(null); // { kind, id }
  const [coolUntil, setCoolUntil] = useState(0);

  // Actualiza el "hace X min" cada minuto
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!coolUntil) return;
    const t = setTimeout(() => setCoolUntil(0), Math.max(0, coolUntil - Date.now()));
    return () => clearTimeout(t);
  }, [coolUntil]);

  const cooling = coolUntil > Date.now();
  const total = (myPing?.count || 0) + (theirPing?.count || 0);
  const pn = partnerName || 'tu pareja';

  function send(kind) {
    if (cooling) return;
    heartbeat();
    setSent({ kind, id: Date.now() });
    setCoolUntil(Date.now() + COOLDOWN);
    onSend(kind);
  }

  let status;
  if (cooling && sent) status = `${thoughtFor(sent.kind).emoji} ¡Enviado a ${pn}!`;
  else if (theirPing?.at) status = `${thoughtFor(theirPing.kind).emoji} ${pn} ${thoughtFor(theirPing.kind).said} · ${timeAgo(theirPing.at)}`;
  else status = `Aún no hay cariños. ¡Manda el primero!`;

  return (
    <FadeIn>
      <View style={[{ borderRadius: 26, marginBottom: 18 }, shadow]}>
        <LinearGradient
          colors={[colors.violet, colors.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: 26, padding: 18, overflow: 'hidden' }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <BeatingHeart />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={{ color: '#fff', fontFamily: fonts.display, fontSize: 20 }}>Pensando en ti</Text>
              <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13, marginTop: 1 }}>
                Mándale un cariño a {pn} con un toque
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 14, marginHorizontal: -4 }}>
            {THOUGHTS.map((t) => {
              const isSent = cooling && sent?.kind === t.key;
              return (
                <ScalePressable
                  key={t.key}
                  onPress={() => send(t.key)}
                  haptic={null}
                  scaleTo={0.9}
                  accessibilityRole="button"
                  accessibilityLabel={`Mandar ${t.label} a ${pn}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: isSent ? '#fff' : 'rgba(255,255,255,0.2)',
                    borderRadius: 999,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    margin: 4,
                    opacity: cooling && !isSent ? 0.55 : 1,
                  }}
                >
                  <Text style={{ fontSize: 16, marginRight: 6 }}>{isSent ? '✓' : t.emoji}</Text>
                  <Text style={{ color: isSent ? colors.primary : '#fff', fontFamily: fonts.bold, fontSize: 13 }}>{t.label}</Text>
                </ScalePressable>
              );
            })}
          </View>

          <View style={{ marginTop: 12, backgroundColor: 'rgba(30,19,48,0.2)', borderRadius: 14, padding: 10 }}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }} numberOfLines={2}>
              {status}
            </Text>
          </View>
          {total > 0 && (
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12, marginTop: 8 }}>
              💞 {total} {total === 1 ? 'cariño enviado' : 'cariños enviados'} entre los dos
            </Text>
          )}

          {sent && cooling && <SentFloat key={sent.id} emoji={thoughtFor(sent.kind).emoji} />}
        </LinearGradient>
      </View>
    </FadeIn>
  );
}

/** Lluvia de emojis a pantalla completa cuando llega un cariño con la app abierta */
export function LoveRain({ emoji }) {
  const { width, height } = Dimensions.get('window');
  const items = useRef(
    Array.from({ length: 14 }, (_, i) => ({
      v: new Animated.Value(0),
      x: ((i * 37) % 100) / 100,
      size: 22 + ((i * 11) % 22),
      delay: (i % 7) * 90,
      e: i % 3 === 0 ? '💗' : emoji,
    }))
  ).current;
  useEffect(() => {
    Animated.stagger(
      40,
      items.map((it) =>
        Animated.sequence([
          Animated.delay(it.delay),
          Animated.timing(it.v, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        ])
      )
    ).start();
  }, []);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden', zIndex: 50, elevation: 50 }}>
      {items.map((it, i) => (
        <Animated.Text
          key={i}
          style={{
            position: 'absolute',
            left: it.x * (width - 40),
            top: height,
            fontSize: it.size,
            opacity: it.v.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] }),
            transform: [{ translateY: it.v.interpolate({ inputRange: [0, 1], outputRange: [0, -height * 0.85] }) }],
          }}
        >
          {it.e}
        </Animated.Text>
      ))}
    </View>
  );
}
