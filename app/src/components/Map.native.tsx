import { useEffect, useRef } from 'react';
import { View, type ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';
import { mapHtml, type MapState } from './mapHtml';

export function LiveMap({ state, style }: { state: MapState; style?: ViewStyle }) {
  const ref = useRef<WebView>(null);
  const loaded = useRef(false);

  const send = (s: MapState) =>
    ref.current?.injectJavaScript(`window.__update(${JSON.stringify(s)}); true;`);
  useEffect(() => { if (loaded.current) send(state); }, [state]);

  return (
    <View style={[{ height: 320, borderRadius: 12, overflow: 'hidden' }, style]}>
      <WebView
        ref={ref}
        originWhitelist={['*']}
        source={{ html: mapHtml }}
        onLoadEnd={() => { loaded.current = true; setTimeout(() => send(state), 300); }}
      />
    </View>
  );
}
