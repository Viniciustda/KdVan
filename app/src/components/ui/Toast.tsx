import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Text } from './Text';

type Tone = 'success' | 'error' | 'info';
type ToastApi = { show: (message: string, tone?: Tone) => void };
const Ctx = createContext<ToastApi>({ show: () => {} });

/** Aviso rápido não bloqueante (substitui alertas para confirmações de sucesso). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const [toast, setToast] = useState<{ id: number; message: string; tone: Tone } | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((message: string, tone: Tone = 'success') => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start();
    timer.current = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setToast(null));
    }, 2800);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [toast, opacity]);

  const api = useMemo<ToastApi>(() => ({ show }), [show]);
  const bg = toast?.tone === 'error' ? colors.dangerSolid : toast?.tone === 'info' ? colors.blue : colors.ok;
  return (
    <Ctx.Provider value={api}>
      {children}
      {toast && (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, bottom: 28, opacity }}>
          <View accessibilityLiveRegion="polite" accessibilityRole="alert"
            style={{ backgroundColor: bg, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, elevation: 4 }}>
            <Text style={{ color: '#ffffff', fontWeight: '600', textAlign: 'center' }}>{toast.message}</Text>
          </View>
        </Animated.View>
      )}
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
