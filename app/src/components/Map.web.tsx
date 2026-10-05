import { createElement, useCallback, useEffect, useRef } from 'react';
import { useLatest } from '../lib/useLatest';
import { View, type ViewStyle } from 'react-native';
import { mapHtml, type MapState } from './mapHtml';

export function LiveMap({ state, style }: { state: MapState; style?: ViewStyle }) {
  const ref = useRef<HTMLIFrameElement | null>(null);
  const loaded = useRef(false);
  const latest = useLatest(state);

  const send = useCallback(
    () => ref.current?.contentWindow?.postMessage({ __map: true, state: latest.current }, '*'),
    [latest],
  );
  useEffect(() => { if (loaded.current) send(); }, [state, send]);

  return (
    <View style={[{ height: 320, borderRadius: 12, overflow: 'hidden' }, style]}>
      {createElement('iframe', {
        ref,
        srcDoc: mapHtml,
        style: { border: 0, width: '100%', height: '100%' },
        onLoad: () => { loaded.current = true; setTimeout(send, 300); },
      })}
    </View>
  );
}
