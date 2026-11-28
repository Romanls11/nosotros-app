import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Share, Switch, Text, View } from 'react-native';
import { colors, shadow, ui } from '../theme';
import { friendlyError, leaveCouple, logout, resetPassword } from '../services';
import { FadeIn, ScalePressable, tap } from './ui';
import { useTheme } from '../themeContext';
import AboutModal from './AboutModal';
import LegalModal from './LegalModal';
import DeleteAccountModal from './DeleteAccountModal';
import { useShowWelcome } from '../welcome';
import { ABOUT } from '../about';
import { useToast } from '../toast';
import { ensureNotificationPermission, formatTime, getReminder, REMINDER_TIMES, saveReminder } from '../reminder';

function Row({ icon, title, subtitle, onPress, danger, right }) {
  return (
    <ScalePressable
      onPress={onPress}
      scaleTo={0.98}
      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16 }}
    >
      <Text style={{ fontSize: 22, width: 36 }}>{icon}</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: danger ? colors.danger : colors.text }}>{title}</Text>
        {!!subtitle && <Text style={{ fontSize: 13, color: colors.muted, marginTop: 2 }}>{subtitle}</Text>}
      </View>
      {right ?? <Text style={{ color: colors.muted, fontSize: 18 }}>›</Text>}
    </ScalePressable>
  );
}

function Section({ title, children, delay }) {
  return (
    <FadeIn delay={delay} style={{ marginTop: 22 }}>
      <Text style={{ fontSize: 12, fontWeight: '800', color: colors.muted, letterSpacing: 1, marginLeft: 6, marginBottom: 8 }}>
        {title.toUpperCase()}
      </Text>
      <View style={[{ backgroundColor: colors.card, borderRadius: 20, overflow: 'hidden' }, shadow]}>{children}</View>
    </FadeIn>
  );
}

function AppearancePicker() {
  const { pref, setPref } = useTheme();
  const options = [
    { k: 'system', icon: '📱', t: 'Sistema' },
    { k: 'light', icon: '☀️', t: 'Claro' },
    { k: 'dark', icon: '🌙', t: 'Oscuro' },
  ];
  return (
    <View style={{ flexDirection: 'row', padding: 8 }}>
      {options.map((o) => {
        const active = pref === o.k;
        return (
          <ScalePressable
            key={o.k}
            onPress={() => setPref(o.k)}
            style={{
              flex: 1,
              marginHorizontal: 4,
              paddingVertical: 12,
              borderRadius: 14,
              alignItems: 'center',
              backgroundColor: active ? colors.primarySoft : 'transparent',
              borderWidth: 1.5,
              borderColor: active ? colors.primary : colors.border,
            }}
          >
            <Text style={{ fontSize: 20 }}>{o.icon}</Text>
            <Text style={{ marginTop: 4, fontWeight: '700', color: active ? colors.primary : colors.muted }}>{o.t}</Text>
          </ScalePressable>
        );
      })}
    </View>
  );
}

const Divider = () => <View style={{ height: 1, backgroundColor: colors.border, marginLeft: 52 }} />;

export default function SettingsModal({
  visible,
  onClose,
  user,
  coupleId,
  couple,
  partnerId,
  push,
  onCheckPush,
  onExport,
  onReminderChanged,
  questions,
  games,
  tests,
}) {
  const [leaving, setLeaving] = useState(false);
  const [reminder, setReminder] = useState(null);
  useEffect(() => {
    if (visible) getReminder().then(setReminder);
  }, [visible]);
  async function updateReminder(patch) {
    const next = { ...reminder, ...patch };
    if (next.enabled && !(await ensureNotificationPermission())) {
      toast('Activa las notificaciones de la app en los ajustes del teléfono', '🔕', 'warn');
      return;
    }
    setReminder(next);
    await saveReminder(next);
    onReminderChanged?.();
    toast(next.enabled ? `Te recordaremos a las ${formatTime(next)}` : 'Recordatorio desactivado', next.enabled ? '🔔' : '🔕', 'info');
  }
  const toast = useToast();
  const [showAbout, setShowAbout] = useState(false);
  const [legalDoc, setLegalDoc] = useState(null);
  const [showDelete, setShowDelete] = useState(false);
  const showWelcome = useShowWelcome();
  const names = couple?.names || {};
  const myName = names[user.uid] || user.displayName || 'Tú';
  const partnerName = partnerId ? names[partnerId] : null;

  function confirmLeave() {
    tap('warning');
    Alert.alert(
      'Desvincular pareja',
      partnerName
        ? `Dejarás de compartir preguntas con ${partnerName}. Las preguntas se quedan guardadas para ${partnerName}.\n\nSi después quieres volver, pídele el código ${couple?.inviteCode}.`
        : 'Se cancelará esta pareja y podrás crear una nueva o unirte con otro código.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desvincular',
          style: 'destructive',
          onPress: async () => {
            setLeaving(true);
            try {
              await leaveCouple(user.uid, coupleId);
              toast('Te desvinculaste de la pareja', '💔', 'info');
              onClose();
            } catch (e) {
              Alert.alert('No se pudo desvincular', friendlyError(e));
            } finally {
              setLeaving(false);
            }
          },
        },
      ]
    );
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 52, paddingBottom: 40 }}>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 16 }}>‹ Volver</Text>
          </Pressable>
          <Text style={[ui.title, { marginTop: 16 }]}>⚙️ Ajustes</Text>

          <Section title="Ustedes" delay={60}>
            <Row icon="🙂" title={myName} subtitle={user.email} right={<View />} />
            <Divider />
            {partnerName ? (
              <Row icon="💞" title={partnerName} subtitle="Tu pareja" right={<View />} />
            ) : (
              <Row
                icon="🔑"
                title={`Código: ${couple?.inviteCode || '—'}`}
                subtitle="Compártelo para que tu pareja se una"
                onPress={() => Share.share({ message: `Únete a nuestra app de preguntas 💞 Mi código es: ${couple?.inviteCode}` })}
              />
            )}
          </Section>

          <Section title="Notificaciones" delay={120}>
            <Row
              icon={push?.ok ? '🔔' : '🔕'}
              title={push?.ok ? 'Activas en este teléfono' : 'No están activas'}
              subtitle={push?.ok ? 'Toca para revisar el estado de los dos' : 'Toca para intentar activarlas y ver el motivo'}
              onPress={onCheckPush}
            />
          </Section>

          {partnerId && reminder && (
            <Section title="Recordatorio diario" delay={140}>
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16 }}>
                <Text style={{ fontSize: 22, width: 36 }}>⏰</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>Pregunta del día</Text>
                  <Text style={{ fontSize: 13, color: colors.muted, marginTop: 2 }}>
                    {reminder.enabled ? `Todos los días a las ${formatTime(reminder)}, solo si no has respondido` : 'Desactivado'}
                  </Text>
                </View>
                <Switch
                  value={reminder.enabled}
                  onValueChange={(v) => updateReminder({ enabled: v })}
                  trackColor={{ true: colors.primary, false: colors.border }}
                  thumbColor="#fff"
                />
              </View>
              {reminder.enabled && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingBottom: 12 }}>
                  {REMINDER_TIMES.map((t) => {
                    const active = t.hour === reminder.hour && t.minute === reminder.minute;
                    return (
                      <ScalePressable
                        key={`${t.hour}:${t.minute}`}
                        onPress={() => updateReminder(t)}
                        style={{
                          margin: 4,
                          paddingHorizontal: 12,
                          paddingVertical: 8,
                          borderRadius: 999,
                          backgroundColor: active ? colors.primary : colors.primarySoft,
                        }}
                      >
                        <Text style={{ fontWeight: '800', color: active ? '#fff' : colors.primary }}>{formatTime(t)}</Text>
                      </ScalePressable>
                    );
                  })}
                </View>
              )}
            </Section>
          )}

          <Section title="Apariencia" delay={150}>
            <AppearancePicker />
          </Section>

          <Section title="Datos" delay={180}>
            <Row icon="📤" title="Exportar a SQL" subtitle="Comparte un respaldo de sus preguntas" onPress={onExport} />
          </Section>

          <Section title="Cuenta" delay={240}>
            <Row
              icon="💔"
              title="Desvincular pareja"
              subtitle="Para unirte a otra pareja o volver a empezar"
              danger
              onPress={confirmLeave}
              right={leaving ? <ActivityIndicator color={colors.danger} /> : undefined}
            />
            <Divider />
            <Row
              icon="🔑"
              title="Cambiar contraseña"
              subtitle="Te enviamos un correo para elegir una nueva"
              onPress={async () => {
                try {
                  await resetPassword(user.email);
                  tap('success');
                  Alert.alert('Correo enviado 📩', `Revisa ${user.email} (y la carpeta de spam) para elegir tu nueva contraseña.`);
                } catch (e) {
                  Alert.alert('No se pudo enviar', friendlyError(e));
                }
              }}
            />
            <Divider />
            <Row
              icon="🚪"
              title="Cerrar sesión"
              subtitle="Para entrar con otra cuenta"
              onPress={() => {
                onClose();
                logout();
              }}
            />
          </Section>

          <Section title="Privacidad y legal" delay={270}>
            <Row icon="🔐" title="Aviso de privacidad" subtitle="Qué datos usamos y tus derechos ARCO" onPress={() => setLegalDoc('privacy')} />
            <Divider />
            <Row icon="📄" title="Términos y condiciones" onPress={() => setLegalDoc('terms')} />
            <Divider />
            <Row
              icon="🗑️"
              title="Eliminar mi cuenta"
              subtitle="Borra tu cuenta y tus datos de forma permanente"
              danger
              onPress={() => setShowDelete(true)}
            />
          </Section>

          <Section title="Información" delay={300}>
            <Row icon="👋" title="Ver bienvenida" subtitle="Repasar cómo funciona la app" onPress={() => { onClose(); showWelcome(); }} />
            <Divider />
            <Row icon="👨‍💻" title="Acerca de" subtitle={`nosotros v${ABOUT.version} · por ${ABOUT.developer.name}`} onPress={() => setShowAbout(true)} />
          </Section>

          <Text style={{ textAlign: 'center', color: colors.muted, marginTop: 28, fontSize: 12 }}>nosotros · v{ABOUT.version}</Text>
          <AboutModal visible={showAbout} onClose={() => setShowAbout(false)} />
          <LegalModal doc={legalDoc} onClose={() => setLegalDoc(null)} />
          <DeleteAccountModal
            visible={showDelete}
            onClose={() => setShowDelete(false)}
            user={user}
            coupleId={coupleId}
            questions={questions}
            games={games}
            tests={tests}
          />
        </ScrollView>
      </View>
    </Modal>
  );
}
