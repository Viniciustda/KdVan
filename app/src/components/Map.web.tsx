import { createElement, useEffect, useRef } from 'react';
import { View, type ViewStyle } from 'react-native';
import { mapHtml, type MapState } from './mapHtml';

export function LiveMap({ state, style }: { state: MapState; style?: ViewStyle }) {
  const ref = useRef<HTMLIFrameElement | null>(null);
  const loaded = useRef(false);
  const latest = useRef(state);
  latest.current = state;

  const send = () => ref.current?.contentWindow?.postMessage({ __map: true, state: latest.current }, '*');
  useEffect(() => { if (loaded.current) send(); }, [state]);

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
